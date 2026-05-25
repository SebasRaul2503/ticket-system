import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import type { JwtPayload, Permission, SystemRole } from '@ticket-system/shared';
import { RefreshTokenEntity } from '../entities/refresh-token.entity';
import { AppConfigService } from '../../../config/app-config.service';
import { UserEntity } from '../../users/entities/user.entity';

export interface IssueTokensInput {
  user: UserEntity;
  familyId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  refreshTokenId: string;
  expiresIn: number;
  familyId: string;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshRepo: Repository<RefreshTokenEntity>,
  ) {}

  private rolesAndPermissions(user: UserEntity): {
    roles: SystemRole[];
    permissions: Permission[];
  } {
    const roles = (user.roles ?? []).map((r) => r.slug as SystemRole);
    const perms = new Set<Permission>();
    for (const role of user.roles ?? []) {
      for (const p of role.permissions ?? []) perms.add(p as Permission);
    }
    return { roles, permissions: Array.from(perms) };
  }

  private accessTtlSeconds(): number {
    return this.parseTtl(this.config.jwt.accessTtl);
  }

  private refreshTtlSeconds(): number {
    return this.parseTtl(this.config.jwt.refreshTtl);
  }

  private parseTtl(input: string): number {
    const m = /^(\d+)([smhd])$/.exec(input);
    if (!m || !m[1] || !m[2]) {
      const n = Number(input);
      if (Number.isFinite(n) && n > 0) return Math.floor(n);
      throw new Error(`Invalid TTL: ${input}`);
    }
    const n = Number.parseInt(m[1], 10);
    const unit = m[2];
    const mult = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86_400;
    return n * mult;
  }

  async issueTokens(input: IssueTokensInput): Promise<IssuedTokens> {
    const { user } = input;
    const familyId = input.familyId ?? uuidv4();
    const { roles, permissions } = this.rolesAndPermissions(user);
    const accessTtl = this.accessTtlSeconds();
    const refreshTtl = this.refreshTtlSeconds();

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      tenantId: user.tenantId,
      roles,
      permissions,
    };
    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: this.config.jwt.accessSecret,
      expiresIn: accessTtl,
    });

    // Refresh token: a JWT containing the refresh-token-row UUID; the row stores
    // a bcrypt hash of the token string itself for stolen-token detection.
    const refreshTokenId = uuidv4();
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, tenantId: user.tenantId, jti: refreshTokenId, fid: familyId },
      { secret: this.config.jwt.refreshSecret, expiresIn: refreshTtl },
    );
    const tokenHash = await bcrypt.hash(refreshToken, this.config.bcryptRounds);

    await this.refreshRepo.save(
      this.refreshRepo.create({
        id: refreshTokenId,
        tenantId: user.tenantId,
        userId: user.id,
        tokenHash,
        familyId,
        expiresAt: new Date(Date.now() + refreshTtl * 1000),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 255) ?? null,
      }),
    );

    return { accessToken, refreshToken, refreshTokenId, expiresIn: accessTtl, familyId };
  }

  async verifyRefreshToken(token: string): Promise<{
    payload: { sub: string; tenantId: string; jti: string; fid: string };
    row: RefreshTokenEntity;
  }> {
    let payload: { sub: string; tenantId: string; jti: string; fid: string };
    try {
      payload = await this.jwt.verifyAsync(token, { secret: this.config.jwt.refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const row = await this.refreshRepo.findOne({ where: { id: payload.jti } });
    if (!row) {
      throw new UnauthorizedException('Refresh token not recognised');
    }
    if (row.userId !== payload.sub || row.tenantId !== payload.tenantId) {
      throw new UnauthorizedException('Refresh token mismatch');
    }
    if (row.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }
    if (row.revokedAt) {
      // Reuse of a revoked token → invalidate the whole family.
      await this.revokeFamily(row.familyId);
      throw new ForbiddenException('Refresh token reuse detected — session revoked');
    }
    const ok = await bcrypt.compare(token, row.tokenHash);
    if (!ok) {
      await this.revokeFamily(row.familyId);
      throw new UnauthorizedException('Refresh token hash mismatch');
    }
    return { payload, row };
  }

  async revokeToken(id: string, replacedBy?: string): Promise<void> {
    await this.refreshRepo.update(
      { id },
      { revokedAt: new Date(), replacedBy: replacedBy ?? null },
    );
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.refreshRepo
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ revokedAt: () => 'COALESCE(revoked_at, now())' })
      .where('family_id = :familyId', { familyId })
      .execute();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshRepo
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ revokedAt: () => 'COALESCE(revoked_at, now())' })
      .where('user_id = :userId', { userId })
      .execute();
  }

  /** Maintenance: drop expired or long-revoked rows. */
  async cleanup(): Promise<number> {
    const threshold = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const res = await this.refreshRepo.delete({ expiresAt: LessThan(threshold) });
    return res.affected ?? 0;
  }
}
