import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { Permission } from '@ticket-system/shared';
import { TenantScopedEntity } from '../../../common/entities/tenant-scoped.entity';
import { TenantEntity } from '../../tenants/entities/tenant.entity';

@Entity('roles')
@Unique('uq_roles_tenant_slug', ['tenantId', 'slug'])
export class RoleEntity extends TenantScopedEntity {
  @ManyToOne(() => TenantEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: TenantEntity;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @Column({ type: 'varchar', length: 80 })
  slug!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description?: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'::text[]" })
  permissions!: Permission[];

  @Column({ type: 'boolean', default: false, name: 'is_system' })
  isSystem!: boolean;
}
