import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { TicketPriority, TicketStatus, TicketType } from '@ticket-system/shared';
import { TenantScopedEntity } from '../../../common/entities/tenant-scoped.entity';
import { TenantEntity } from '../../tenants/entities/tenant.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('tickets')
@Unique('uq_tickets_tenant_number', ['tenantId', 'number'])
export class TicketEntity extends TenantScopedEntity {
  @ManyToOne(() => TenantEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: TenantEntity;

  /** Per-tenant sequential number (e.g. "TS-42"). */
  @Index()
  @Column({ type: 'integer' })
  number!: number;

  @Index()
  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Index()
  @Column({ type: 'enum', enum: TicketStatus, default: TicketStatus.OPEN })
  status!: TicketStatus;

  @Index()
  @Column({ type: 'enum', enum: TicketPriority, default: TicketPriority.MEDIUM })
  priority!: TicketPriority;

  @Index()
  @Column({ type: 'enum', enum: TicketType, default: TicketType.REQUEST })
  type!: TicketType;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT', eager: true })
  @JoinColumn({ name: 'reporter_id' })
  reporter!: UserEntity;

  @Index()
  @Column('uuid', { name: 'reporter_id' })
  reporterId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true, eager: true })
  @JoinColumn({ name: 'assignee_id' })
  assignee?: UserEntity | null;

  @Index()
  @Column('uuid', { name: 'assignee_id', nullable: true })
  assigneeId?: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'::text[]" })
  tags!: string[];

  @Column({ type: 'timestamptz', nullable: true, name: 'due_date' })
  dueDate?: Date | null;

  @Column({ type: 'timestamptz', nullable: true, name: 'resolved_at' })
  resolvedAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true, name: 'closed_at' })
  closedAt?: Date | null;
}
