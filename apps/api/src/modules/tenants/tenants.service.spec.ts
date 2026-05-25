import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { TenantEntity } from './entities/tenant.entity';
import { RoleEntity } from '../roles/entities/role.entity';
import { SystemRole } from '@ticket-system/shared';

describe('TenantsService', () => {
  let service: TenantsService;
  let tenantsRepo: jest.Mocked<Pick<Repository<TenantEntity>, 'findOne'>>;
  const savedRoles: RoleEntity[] = [];
  const savedTenants: TenantEntity[] = [];

  beforeEach(async () => {
    savedRoles.length = 0;
    savedTenants.length = 0;

    tenantsRepo = {
      findOne: jest.fn().mockResolvedValue(null),
    };

    const txTenantRepo = {
      create: (obj: Partial<TenantEntity>) =>
        ({ id: 'tenant-uuid', version: 1, ...obj }) as TenantEntity,
      save: jest.fn().mockImplementation(async (e: TenantEntity) => {
        savedTenants.push(e);
        return e;
      }),
    };
    const txRoleRepo = {
      create: (obj: Partial<RoleEntity>) => obj as RoleEntity,
      save: jest.fn().mockImplementation(async (entities: RoleEntity[]) => {
        savedRoles.push(...entities);
        return entities;
      }),
    };

    const dataSource = {
      transaction: async (cb: (m: { getRepository: (e: unknown) => unknown }) => unknown) =>
        cb({
          getRepository: (e: unknown) => (e === TenantEntity ? txTenantRepo : txRoleRepo),
        }),
    } as unknown as DataSource;

    const moduleRef = await Test.createTestingModule({
      providers: [
        TenantsService,
        { provide: getRepositoryToken(TenantEntity), useValue: tenantsRepo },
        { provide: getRepositoryToken(RoleEntity), useValue: { findOne: jest.fn() } },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = moduleRef.get(TenantsService);
  });

  it('creates the tenant and seeds 4 system roles', async () => {
    const result = await service.createTenantWithSystemRoles({ name: 'Acme', slug: 'acme' });
    expect(result.tenant.slug).toBe('acme');
    expect(result.tenant.name).toBe('Acme');
    expect(savedTenants).toHaveLength(1);
    expect(savedRoles).toHaveLength(4);
    const slugs = savedRoles.map((r) => r.slug);
    expect(slugs).toEqual(
      expect.arrayContaining([SystemRole.OWNER, SystemRole.ADMIN, SystemRole.AGENT, SystemRole.CUSTOMER]),
    );
    expect(savedRoles.every((r) => r.isSystem === true)).toBe(true);
  });

  it('rejects an invalid slug', async () => {
    await expect(
      service.createTenantWithSystemRoles({ name: 'X', slug: 'Bad Slug!' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a duplicate slug', async () => {
    tenantsRepo.findOne.mockResolvedValueOnce({ id: 'x' } as TenantEntity);
    await expect(
      service.createTenantWithSystemRoles({ name: 'X', slug: 'taken' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('normalises slug to lowercase', async () => {
    await service.createTenantWithSystemRoles({ name: 'X', slug: 'MIXED-Case' });
    expect(savedTenants[0]?.slug).toBe('mixed-case');
  });
});
