import { Test } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Permission, SystemRole, TenantPlan } from '@ticket-system/shared';

import { AuthService } from './auth.service';
import { TokenService } from './services/token.service';
import { TenantsService } from '../tenants/tenants.service';
import { RolesService } from '../roles/roles.service';
import { UsersService } from '../users/users.service';
import { AppConfigService } from '../../config/app-config.service';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { TenantEntity } from '../tenants/entities/tenant.entity';
import { UserEntity } from '../users/entities/user.entity';
import { RoleEntity } from '../roles/entities/role.entity';

function makeTenant(overrides: Partial<TenantEntity> = {}): TenantEntity {
  return {
    id: 't1',
    name: 'Acme',
    slug: 'acme',
    plan: TenantPlan.FREE,
    isActive: true,
    settings: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    version: 1,
    ...overrides,
  } as TenantEntity;
}

function makeUser(passwordHash: string, overrides: Partial<UserEntity> = {}): UserEntity {
  const ownerRole = {
    id: 'r-owner',
    slug: SystemRole.OWNER,
    permissions: [Permission.TICKET_READ_ALL, Permission.TICKET_DELETE],
  } as RoleEntity;
  return {
    id: 'u1',
    tenantId: 't1',
    email: 'owner@acme.test',
    passwordHash,
    firstName: 'Owner',
    lastName: 'McAcme',
    isActive: true,
    roles: [ownerRole],
    ...overrides,
  } as UserEntity;
}

describe('AuthService.login', () => {
  let auth: AuthService;
  let usersFindByEmail: jest.Mock;
  let tenantsFindBySlug: jest.Mock;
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
    usersFindByEmail = jest.fn();
    tenantsFindBySlug = jest.fn();

    const refreshRepo = {
      create: (e: unknown) => e,
      save: jest.fn(async (e) => e),
      findOne: jest.fn(),
      update: jest.fn(),
      createQueryBuilder: () => ({
        update: () => ({ set: () => ({ where: () => ({ execute: jest.fn() }) }) }),
      }),
      delete: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({})],
      providers: [
        AuthService,
        TokenService,
        { provide: AppConfigService, useValue: config },
        {
          provide: TenantsService,
          useValue: {
            findBySlug: (slug: string) => tenantsFindBySlug(slug),
            requireById: jest.fn(),
            createTenantWithSystemRoles: jest.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findByEmailInTenant: (...args: unknown[]) => usersFindByEmail(...args),
            requireById: jest.fn(),
            create: jest.fn(),
            touchLastLogin: jest.fn(),
          },
        },
        { provide: RolesService, useValue: { findByTenantAndSlug: jest.fn() } },
        { provide: getRepositoryToken(RefreshTokenEntity), useValue: refreshRepo },
      ],
    }).compile();
    auth = moduleRef.get(AuthService);
  });

  it('issues tokens on valid credentials', async () => {
    const tenant = makeTenant();
    const hash = await bcrypt.hash('CorrectHorse!Battery1', 4);
    tenantsFindBySlug.mockResolvedValueOnce(tenant);
    usersFindByEmail.mockResolvedValueOnce(makeUser(hash));

    const result = await auth.login(
      { email: 'owner@acme.test', password: 'CorrectHorse!Battery1', tenantSlug: 'acme' },
      {},
    );
    expect(result.user.email).toBe('owner@acme.test');
    expect(result.tokens.accessToken).toBeTruthy();
    expect(result.tokens.refreshToken).toBeTruthy();
  });

  it('rejects with the same exception for missing tenant', async () => {
    tenantsFindBySlug.mockResolvedValueOnce(null);
    await expect(
      auth.login({ email: 'x@y.com', password: 'whatever12345!', tenantSlug: 'noop' }, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects with the same exception for wrong password (no enumeration)', async () => {
    const tenant = makeTenant();
    const hash = await bcrypt.hash('CorrectHorse!Battery1', 4);
    tenantsFindBySlug.mockResolvedValueOnce(tenant);
    usersFindByEmail.mockResolvedValueOnce(makeUser(hash));
    await expect(
      auth.login(
        { email: 'owner@acme.test', password: 'WRONG-password-!1', tenantSlug: 'acme' },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects with the same exception for non-existent user', async () => {
    tenantsFindBySlug.mockResolvedValueOnce(makeTenant());
    usersFindByEmail.mockResolvedValueOnce(null);
    await expect(
      auth.login(
        { email: 'ghost@nope.test', password: 'WhateverGoodPwd!1', tenantSlug: 'acme' },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects disabled tenants', async () => {
    tenantsFindBySlug.mockResolvedValueOnce(makeTenant({ isActive: false }));
    await expect(
      auth.login(
        { email: 'owner@acme.test', password: 'GoodPassword!1234', tenantSlug: 'acme' },
        {},
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects disabled users (using same UnauthorizedException as wrong password)', async () => {
    const tenant = makeTenant();
    const hash = await bcrypt.hash('CorrectHorse!Battery1', 4);
    tenantsFindBySlug.mockResolvedValueOnce(tenant);
    usersFindByEmail.mockResolvedValueOnce(makeUser(hash, { isActive: false }));
    await expect(
      auth.login(
        { email: 'owner@acme.test', password: 'CorrectHorse!Battery1', tenantSlug: 'acme' },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects login without tenantSlug (multi-tenant must specify)', async () => {
    await expect(
      auth.login({ email: 'x@y.com', password: 'CorrectHorse!12' }, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('AuthService.registerTenant', () => {
  it('rejects when slug is already taken', async () => {
    const tenantsFindBySlug = jest.fn().mockResolvedValueOnce(makeTenant());
    const refreshRepo = {
      create: (e: unknown) => e,
      save: jest.fn(async (e) => e),
      findOne: jest.fn(),
      update: jest.fn(),
      createQueryBuilder: () => ({
        update: () => ({ set: () => ({ where: () => ({ execute: jest.fn() }) }) }),
      }),
      delete: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({})],
      providers: [
        AuthService,
        TokenService,
        {
          provide: AppConfigService,
          useValue: {
            jwt: { accessSecret: 'a'.repeat(32), refreshSecret: 'b'.repeat(32), accessTtl: '15m', refreshTtl: '7d' },
            bcryptRounds: 4,
          },
        },
        {
          provide: TenantsService,
          useValue: {
            findBySlug: tenantsFindBySlug,
            createTenantWithSystemRoles: jest.fn(),
            requireById: jest.fn(),
          },
        },
        { provide: UsersService, useValue: {} },
        { provide: RolesService, useValue: {} },
        { provide: getRepositoryToken(RefreshTokenEntity), useValue: refreshRepo },
      ],
    }).compile();
    const svc = moduleRef.get(AuthService);
    await expect(
      svc.registerTenant(
        {
          tenantName: 'X',
          tenantSlug: 'acme',
          email: 'a@b.com',
          password: 'Password1234!',
          firstName: 'A',
          lastName: 'B',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
