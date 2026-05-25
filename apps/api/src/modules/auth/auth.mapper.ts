import { TenantEntity } from '../tenants/entities/tenant.entity';
import { UserEntity } from '../users/entities/user.entity';
import { IssuedTokens } from './services/token.service';
import { AuthResponseDto, PublicUserDto, TenantDto } from './dto/auth-response.dto';

export function toPublicUser(user: UserEntity): PublicUserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
  };
}

export function toTenantDto(tenant: TenantEntity): TenantDto {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    plan: tenant.plan,
    isActive: tenant.isActive,
    createdAt: tenant.createdAt.toISOString(),
    updatedAt: tenant.updatedAt.toISOString(),
  };
}

export function toAuthResponse(
  user: UserEntity,
  tenant: TenantEntity,
  tokens: IssuedTokens,
): AuthResponseDto {
  return {
    user: toPublicUser(user),
    tenant: toTenantDto(tenant),
    tokens: {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
    },
  };
}
