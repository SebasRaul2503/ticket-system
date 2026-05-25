import { SetMetadata } from '@nestjs/common';
import type { Permission } from '@ticket-system/shared';

export const PERMISSIONS_KEY = 'auth:requiredPermissions';
export const RequirePermissions = (
  ...permissions: Permission[]
): MethodDecorator & ClassDecorator => SetMetadata(PERMISSIONS_KEY, permissions);
