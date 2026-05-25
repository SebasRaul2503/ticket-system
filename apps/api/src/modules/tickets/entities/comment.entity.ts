import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { TenantScopedEntity } from '../../../common/entities/tenant-scoped.entity';
import { TicketEntity } from './ticket.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('ticket_comments')
export class CommentEntity extends TenantScopedEntity {
  @ManyToOne(() => TicketEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id' })
  ticket!: TicketEntity;

  @Index()
  @Column('uuid', { name: 'ticket_id' })
  ticketId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT', eager: true })
  @JoinColumn({ name: 'author_id' })
  author!: UserEntity;

  @Index()
  @Column('uuid', { name: 'author_id' })
  authorId!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'boolean', default: false, name: 'is_internal' })
  isInternal!: boolean;
}
