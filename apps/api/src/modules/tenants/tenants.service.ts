import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { TenantPlan } from '@ticket-system/shared';
import { TenantEntity } from './entities/tenant.entity';
import { RoleEntity } from '../roles/entities/role.entity';
import { SYSTEM_ROLE_TEMPLATES } from '../roles/role-templates';

export interface CreateTenantInput {
  name: string;
  slug: string;
  plan?: TenantPlan;
}

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(TenantEntity)
    private readonly tenantsRepo: Repository<TenantEntity>,
    @InjectRepository(RoleEntity)
    private readonly rolesRepo: Repository<RoleEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findBySlug(slug: string): Promise<TenantEntity | null> {
    return this.tenantsRepo.findOne({ where: { slug } });
  }

  async findById(id: string): Promise<TenantEntity | null> {
    return this.tenantsRepo.findOne({ where: { id } });
  }

  async requireById(id: string): Promise<TenantEntity> {
    const tenant = await this.findById(id);
    if (!tenant) throw new NotFoundException(`Tenant ${id} not found`);
    return tenant;
  }

  /**
   * Creates a tenant and its four system roles atomically. Slugs are case-normalised.
   */
  async createTenantWithSystemRoles(input: CreateTenantInput): Promise<{
    tenant: TenantEntity;
    roles: RoleEntity[];
  }> {
    const slug = input.slug.trim().toLowerCase();
    if (!/^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])?$/.test(slug)) {
      throw new ConflictException('Invalid tenant slug — must be lowercase alphanumeric/hyphen.');
    }
    const existing = await this.tenantsRepo.findOne({ where: { slug } });
    if (existing) throw new ConflictException(`Tenant slug "${slug}" is already taken`);

    return this.dataSource.transaction(async (manager) => {
      const tenantRepo = manager.getRepository(TenantEntity);
      const roleRepo = manager.getRepository(RoleEntity);

      const tenant = tenantRepo.create({
        name: input.name.trim(),
        slug,
        plan: input.plan ?? TenantPlan.FREE,
      });
      await tenantRepo.save(tenant);

      const roles = SYSTEM_ROLE_TEMPLATES.map((tpl) =>
        roleRepo.create({
          tenantId: tenant.id,
          slug: tpl.slug,
          name: tpl.name,
          description: tpl.description,
          permissions: tpl.permissions,
          isSystem: true,
        }),
      );
      await roleRepo.save(roles);

      return { tenant, roles };
    });
  }
}
