import { Permission, SystemRole } from '@ticket-system/shared';

/**
 * Canonical permission sets for the four system roles. Seeded per tenant when the
 * tenant is created. Tenant owners can later override these (custom roles), but
 * the system roles' slugs are stable.
 */
export interface RoleTemplate {
  slug: SystemRole;
  name: string;
  description: string;
  permissions: Permission[];
}

export const SYSTEM_ROLE_TEMPLATES: RoleTemplate[] = [
  {
    slug: SystemRole.OWNER,
    name: 'Owner',
    description: 'Full administrative access including billing and tenant settings.',
    permissions: Object.values(Permission),
  },
  {
    slug: SystemRole.ADMIN,
    name: 'Admin',
    description: 'Manage users, roles, and all tickets within the tenant.',
    permissions: [
      Permission.USER_CREATE,
      Permission.USER_READ,
      Permission.USER_UPDATE,
      Permission.USER_DELETE,
      Permission.ROLE_MANAGE,
      Permission.TICKET_CREATE,
      Permission.TICKET_READ_ALL,
      Permission.TICKET_UPDATE_ALL,
      Permission.TICKET_DELETE,
      Permission.TICKET_ASSIGN,
      Permission.COMMENT_CREATE,
      Permission.COMMENT_DELETE_ANY,
      Permission.COMMENT_INTERNAL,
    ],
  },
  {
    slug: SystemRole.AGENT,
    name: 'Agent',
    description: 'Handle assigned tickets and collaborate with the team.',
    permissions: [
      Permission.USER_READ,
      Permission.TICKET_READ_ALL,
      Permission.TICKET_UPDATE_ASSIGNED,
      Permission.TICKET_ASSIGN,
      Permission.COMMENT_CREATE,
      Permission.COMMENT_DELETE_OWN,
      Permission.COMMENT_INTERNAL,
    ],
  },
  {
    slug: SystemRole.CUSTOMER,
    name: 'Customer',
    description: 'Create and follow up on their own tickets.',
    permissions: [
      Permission.TICKET_CREATE,
      Permission.TICKET_READ_OWN,
      Permission.COMMENT_CREATE,
      Permission.COMMENT_DELETE_OWN,
    ],
  },
];
