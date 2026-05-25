import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { SystemRole } from '@ticket-system/shared';
import { AppConfigService } from '../../config/app-config.service';
import { TenantsService } from '../tenants/tenants.service';
import { RolesService } from '../roles/roles.service';
import { UsersService } from '../users/users.service';
import { UserEntity } from '../users/entities/user.entity';
import { TenantEntity } from '../tenants/entities/tenant.entity';
import { TokenService, IssuedTokens } from './services/token.service';
import { LoginDto } from './dto/login.dto';
import { RegisterTenantDto } from './dto/register-tenant.dto';

export interface AuthContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuthResult {
  user: UserEntity;
  tenant: TenantEntity;
  tokens: IssuedTokens;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly config: AppConfigService,
    private readonly tenants: TenantsService,
    private readonly roles: RolesService,
    private readonly users: UsersService,
    private readonly tokens: TokenService,
  ) {}

  async registerTenant(dto: RegisterTenantDto, ctx: AuthContext): Promise<AuthResult> {
    const existing = await this.tenants.findBySlug(dto.tenantSlug);
    if (existing) throw new ConflictException(`Tenant slug "${dto.tenantSlug}" is taken`);

    const { tenant } = await this.tenants.createTenantWithSystemRoles({
      name: dto.tenantName,
      slug: dto.tenantSlug,
    });
    const ownerRole = await this.roles.findByTenantAndSlug(tenant.id, SystemRole.OWNER);
    const passwordHash = await bcrypt.hash(dto.password, this.config.bcryptRounds);
    const user = await this.users.create({
      tenantId: tenant.id,
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      roles: [ownerRole],
    });
    // re-load with roles eager (create returned the same instance)
    const reloaded = await this.users.requireById(user.id, tenant.id);
    const tokens = await this.tokens.issueTokens({ user: reloaded, ...ctx });
    await this.users.touchLastLogin(user.id);
    return { user: reloaded, tenant, tokens };
  }

  async login(dto: LoginDto, ctx: AuthContext): Promise<AuthResult> {
    let tenant: TenantEntity | null;
    if (dto.tenantSlug) {
      tenant = await this.tenants.findBySlug(dto.tenantSlug);
      if (!tenant) throw new UnauthorizedException('Invalid credentials');
    } else {
      // Without a tenant slug we don't know which tenant the email lives under; this
      // path is primarily for tenant subdomain deployments where the slug is implied.
      throw new UnauthorizedException('tenantSlug is required for login');
    }
    if (!tenant.isActive) {
      throw new ForbiddenException('Tenant is disabled');
    }

    const user = await this.users.findByEmailInTenant(tenant.id, dto.email);
    // Always run bcrypt to mitigate user-enumeration timing.
    const hash = user?.passwordHash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinval';
    const ok = await bcrypt.compare(dto.password, hash);
    if (!user || !ok || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.tokens.issueTokens({ user, ...ctx });
    await this.users.touchLastLogin(user.id);
    return { user, tenant, tokens };
  }

  async refresh(
    refreshToken: string,
    ctx: AuthContext,
  ): Promise<{ tokens: IssuedTokens; user: UserEntity; tenant: TenantEntity }> {
    const { payload, row } = await this.tokens.verifyRefreshToken(refreshToken);
    const tenant = await this.tenants.requireById(payload.tenantId);
    if (!tenant.isActive) throw new ForbiddenException('Tenant is disabled');
    const user = await this.users.requireById(payload.sub, tenant.id);
    if (!user.isActive) throw new ForbiddenException('User is disabled');

    const next = await this.tokens.issueTokens({
      user,
      familyId: row.familyId,
      ...ctx,
    });
    await this.tokens.revokeToken(row.id, next.refreshTokenId);
    return { tokens: next, user, tenant };
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const { row } = await this.tokens.verifyRefreshToken(refreshToken);
      await this.tokens.revokeFamily(row.familyId);
    } catch (err) {
      if (err instanceof UnauthorizedException || err instanceof NotFoundException) {
        // Already-expired / not-found is acceptable: idempotent logout.
        return;
      }
      throw err;
    }
  }

  async me(userId: string, tenantId: string): Promise<{ user: UserEntity; tenant: TenantEntity }> {
    const tenant = await this.tenants.requireById(tenantId);
    const user = await this.users.requireById(userId, tenantId);
    return { user, tenant };
  }
}
