import type { ISODateString, UUID } from './common.types';
import type { Role } from './role.types';

export interface User {
  id: UUID;
  tenantId: UUID;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  roles: Role[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
  lastLoginAt?: ISODateString | null;
}

export interface PublicUser {
  id: UUID;
  email: string;
  firstName: string;
  lastName: string;
}
