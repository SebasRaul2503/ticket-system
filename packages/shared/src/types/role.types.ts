import type { UUID } from './common.types';

export enum SystemRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  AGENT = 'agent',
  CUSTOMER = 'customer',
}

export enum Permission {
  // Tenant
  TENANT_MANAGE = 'tenant:manage',

  // Users
  USER_CREATE = 'user:create',
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',

  // Tickets
  TICKET_CREATE = 'ticket:create',
  TICKET_READ_ALL = 'ticket:read:all',
  TICKET_READ_ASSIGNED = 'ticket:read:assigned',
  TICKET_READ_OWN = 'ticket:read:own',
  TICKET_UPDATE_ALL = 'ticket:update:all',
  TICKET_UPDATE_ASSIGNED = 'ticket:update:assigned',
  TICKET_DELETE = 'ticket:delete',
  TICKET_ASSIGN = 'ticket:assign',

  // Comments
  COMMENT_CREATE = 'comment:create',
  COMMENT_DELETE_OWN = 'comment:delete:own',
  COMMENT_DELETE_ANY = 'comment:delete:any',
  COMMENT_INTERNAL = 'comment:internal',

  // Roles
  ROLE_MANAGE = 'role:manage',
}

export interface Role {
  id: UUID;
  tenantId: UUID;
  name: string;
  slug: string;
  description?: string;
  permissions: Permission[];
  isSystem: boolean;
}
