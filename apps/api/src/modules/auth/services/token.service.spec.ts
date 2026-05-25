import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Permission, SystemRole } from '@ticket-system/shared';
import * as bcrypt from 'bcryptjs';
import { TokenService } from './token.service';
import { AppConfigService } from '../../../config/app-config.service';
import { RefreshTokenEntity } from '../entities/refresh-token.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { RoleEntity } from '../../roles/entities/role.entity';

describe('TokenService', () => {
  let service: TokenService;
  const stored: Record<string, RefreshTokenEntity> = {};
  const updates: Array<{ where: unknown; set: unknown }> = [];

  const refreshRepo = {
    create: (e: Partial<RefreshTokenEntity>) => e as RefreshTokenEntity,
    save: jest.fn(async (e: RefreshTokenEntity) => {
      stored[e.id] = e;
      return e;
    }),
    findOne: jest.fn(async ({ where }: { where: { id: string } }) => stored[where.id] ?? null),
    update: jest.fn(async (where: { id: string }, set: Partial<RefreshTokenEntity>) => {
      const row = stored[where.id];
      if (row) Object.assign(row, set);
      updates.push({ where, set });
      return { affected: row ? 1 : 0 };
    }),
    createQueryBuilder: () => ({
      update: () => ({
        set: () => ({
          where: () => ({ execute: jest.fn() }),
        }),
      }),
    }),
    delete: jest.fn(async () => ({ affected: 0 })),
  };

  const config: Partial<AppConfigService> = {
    jwt: {
      accessSecret: 'a'.repeat(32),
      refreshSecret: 'b'.repeat(32),
      accessTtl: '15m',
      refreshTtl: '7d',
    },
    bcryptRounds: 4,
  };

  beforeEach(async () => {
    refreshRepo.save.mockClear();
    refreshRepo.findOne.mockClear();
    refreshRepo.update.mockClear();
    Object.keys(stored).forEach((k) => delete stored[k]);
    const moduleRef = await Test.createTestingModule({
      providers: [
        TokenService,
        { provide: JwtService, useValue: new JwtService({}) },
        { provide: AppConfigService, useValue: config },
        { provide: getRepositoryToken(RefreshTokenEntity), useValue: refreshRepo },
      ],
    }).compile();
    service = moduleRef.get(TokenService);
  });

  function buildUser(): UserEntity {
    const role = {
      id: 'r1',
      slug: SystemRole.OWNER,
      permissions: [Permission.TICKET_READ_ALL, Permission.TICKET_DELETE],
    } as RoleEntity;
    return {
      id: 'u1',
      tenantId: 't1',
      email: 'u@t.test',
      passwordHash: 'x',
      firstName: 'U',
      lastName: 'T',
      isActive: true,
      roles: [role],
    } as UserEntity;
  }

  it('issues access + refresh tokens and persists a bcrypt-hashed row', async () => {
    const out = await service.issueTokens({ user: buildUser() });
    expect(out.accessToken).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(out.refreshToken).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(out.expiresIn).toBe(15 * 60);
    const row = stored[out.refreshTokenId];
    expect(row).toBeDefined();
    expect(await bcrypt.compare(out.refreshToken, row!.tokenHash)).toBe(true);
  });

  it('verifyRefreshToken accepts a freshly-issued token', async () => {
    const issued = await service.issueTokens({ user: buildUser() });
    const { row, payload } = await service.verifyRefreshToken(issued.refreshToken);
    expect(row.id).toBe(issued.refreshTokenId);
    expect(payload.sub).toBe('u1');
  });

  it('verifyRefreshToken rejects an unknown JWT signature', async () => {
    await expect(service.verifyRefreshToken('not.a.jwt')).rejects.toThrow();
  });

  it('reusing a revoked refresh token revokes the whole family', async () => {
    const issued = await service.issueTokens({ user: buildUser() });
    // Mark row revoked manually
    stored[issued.refreshTokenId]!.revokedAt = new Date();
    await expect(service.verifyRefreshToken(issued.refreshToken)).rejects.toThrow(
      /reuse|revoked/i,
    );
  });

  it('access token payload embeds tenantId, roles, and permissions', async () => {
    const out = await service.issueTokens({ user: buildUser() });
    const decoded = JSON.parse(
      Buffer.from(out.accessToken.split('.')[1]!, 'base64url').toString('utf8'),
    );
    expect(decoded.tenantId).toBe('t1');
    expect(decoded.roles).toContain(SystemRole.OWNER);
    expect(decoded.permissions).toEqual(
      expect.arrayContaining([Permission.TICKET_READ_ALL, Permission.TICKET_DELETE]),
    );
  });
});
