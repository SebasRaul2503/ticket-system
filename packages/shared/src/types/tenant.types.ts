import type { ISODateString, UUID } from './common.types';

export interface Tenant {
  id: UUID;
  name: string;
  slug: string;
  plan: TenantPlan;
  isActive: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export enum TenantPlan {
  FREE = 'free',
  STARTER = 'starter',
  PRO = 'pro',
  ENTERPRISE = 'enterprise',
}
