import type { PublicUser } from './user.types';
import type { Tenant } from './tenant.types';
import type { Permission, SystemRole } from './role.types';

export interface LoginRequest {
  email: string;
  password: string;
  tenantSlug?: string;
}

export interface RegisterTenantRequest {
  tenantName: string;
  tenantSlug: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: PublicUser;
  tenant: Tenant;
  tokens: AuthTokens;
}

export interface JwtPayload {
  sub: string;
  email: string;
  tenantId: string;
  roles: SystemRole[];
  permissions: Permission[];
  iat?: number;
  exp?: number;
}
