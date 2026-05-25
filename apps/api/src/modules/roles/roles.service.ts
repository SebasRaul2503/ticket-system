import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SystemRole } from '@ticket-system/shared';
import { RoleEntity } from './entities/role.entity';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly rolesRepo: Repository<RoleEntity>,
  ) {}

  async findByTenantAndSlug(tenantId: string, slug: SystemRole | string): Promise<RoleEntity> {
    const role = await this.rolesRepo.findOne({ where: { tenantId, slug } });
    if (!role) {
      throw new NotFoundException(`Role "${slug}" not found in tenant ${tenantId}`);
    }
    return role;
  }

  async findByTenantAndSlugs(tenantId: string, slugs: string[]): Promise<RoleEntity[]> {
    if (slugs.length === 0) return [];
    return this.rolesRepo.find({ where: { tenantId, slug: In(slugs) } });
  }

  async listForTenant(tenantId: string): Promise<RoleEntity[]> {
    return this.rolesRepo.find({ where: { tenantId }, order: { name: 'ASC' } });
  }
}
