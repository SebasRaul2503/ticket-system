import { Column, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

/**
 * Base for entities that belong to a single tenant. The tenant_id column is
 * indexed and queries must include it — this is enforced at the repository
 * layer (TenantScopedRepository) and verified by tenant-isolation tests.
 */
export abstract class TenantScopedEntity extends BaseEntity {
  @Index()
  @Column('uuid', { name: 'tenant_id' })
  tenantId!: string;
}
