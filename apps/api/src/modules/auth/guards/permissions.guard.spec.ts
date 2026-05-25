import { Reflector } from '@nestjs/core';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Permission } from '@ticket-system/shared';
import { PermissionsGuard } from './permissions.guard';

function ctxFor(user: { permissions: string[] } | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }) as never,
    getHandler: () => ({}) as never,
    getClass: () => ({}) as never,
  } as ExecutionContext;
}

describe('PermissionsGuard', () => {
  it('allows when no permissions are required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    expect(guard.canActivate(ctxFor({ permissions: [] }))).toBe(true);
  });

  it('rejects when user is missing a required permission', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([Permission.TICKET_DELETE]),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    expect(() => guard.canActivate(ctxFor({ permissions: [Permission.TICKET_READ_ALL] }))).toThrow(
      ForbiddenException,
    );
  });

  it('allows when user has all required permissions', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue([Permission.TICKET_READ_ALL, Permission.TICKET_ASSIGN]),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    expect(
      guard.canActivate(
        ctxFor({ permissions: [Permission.TICKET_READ_ALL, Permission.TICKET_ASSIGN, Permission.TICKET_CREATE] }),
      ),
    ).toBe(true);
  });

  it('rejects when no user attached', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([Permission.TICKET_READ_ALL]),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    expect(() => guard.canActivate(ctxFor(undefined))).toThrow(ForbiddenException);
  });
});
