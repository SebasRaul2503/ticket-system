import { Permission, SystemRole } from '@ticket-system/shared';
import { SYSTEM_ROLE_TEMPLATES } from './role-templates';

describe('Role templates', () => {
  it('contains exactly the four system roles', () => {
    const slugs = SYSTEM_ROLE_TEMPLATES.map((t) => t.slug);
    expect(slugs).toEqual([SystemRole.OWNER, SystemRole.ADMIN, SystemRole.AGENT, SystemRole.CUSTOMER]);
  });

  it('OWNER has every permission', () => {
    const owner = SYSTEM_ROLE_TEMPLATES.find((t) => t.slug === SystemRole.OWNER);
    expect(owner).toBeDefined();
    expect(owner?.permissions.sort()).toEqual(Object.values(Permission).sort());
  });

  it('CUSTOMER cannot read all tickets or delete others comments', () => {
    const customer = SYSTEM_ROLE_TEMPLATES.find((t) => t.slug === SystemRole.CUSTOMER)!;
    expect(customer.permissions).not.toContain(Permission.TICKET_READ_ALL);
    expect(customer.permissions).not.toContain(Permission.COMMENT_DELETE_ANY);
    expect(customer.permissions).toContain(Permission.TICKET_READ_OWN);
  });

  it('AGENT cannot delete tickets or manage users', () => {
    const agent = SYSTEM_ROLE_TEMPLATES.find((t) => t.slug === SystemRole.AGENT)!;
    expect(agent.permissions).not.toContain(Permission.TICKET_DELETE);
    expect(agent.permissions).not.toContain(Permission.USER_CREATE);
    expect(agent.permissions).toContain(Permission.TICKET_UPDATE_ASSIGNED);
  });
});
