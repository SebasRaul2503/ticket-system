import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { TenantScopedEntity } from '../../../common/entities/tenant-scoped.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('auth_refresh_tokens')
export class RefreshTokenEntity extends TenantScopedEntity {
  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Index()
  @Column('uuid', { name: 'user_id' })
  userId!: string;

  /** bcrypt hash of the refresh token. */
  @Column({ type: 'varchar', length: 255, name: 'token_hash' })
  tokenHash!: string;

  /** Family ID groups parent/child tokens so rotation can revoke an entire family on reuse. */
  @Index()
  @Column('uuid', { name: 'family_id' })
  familyId!: string;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', name: 'revoked_at', nullable: true })
  revokedAt?: Date | null;

  @Column({ type: 'varchar', length: 64, nullable: true, name: 'replaced_by' })
  replacedBy?: string | null;

  @Column({ type: 'varchar', length: 45, nullable: true, name: 'ip_address' })
  ipAddress?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true, name: 'user_agent' })
  userAgent?: string | null;
}
