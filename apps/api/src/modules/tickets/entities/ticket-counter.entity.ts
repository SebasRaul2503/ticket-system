import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Stores the last allocated ticket number per tenant. We increment with
 * SELECT ... FOR UPDATE inside the create transaction so concurrent inserts
 * cannot duplicate numbers within a tenant.
 */
@Entity('ticket_counters')
export class TicketCounterEntity {
  @PrimaryColumn('uuid', { name: 'tenant_id' })
  tenantId!: string;

  @Column({ type: 'integer', name: 'last_number', default: 0 })
  lastNumber!: number;
}
