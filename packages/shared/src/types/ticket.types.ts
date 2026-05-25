import type { ISODateString, UUID } from './common.types';
import type { PublicUser } from './user.types';

export enum TicketStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  PENDING = 'pending',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
  CANCELLED = 'cancelled',
}

export enum TicketPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum TicketType {
  INCIDENT = 'incident',
  REQUEST = 'request',
  PROBLEM = 'problem',
  QUESTION = 'question',
  TASK = 'task',
}

export interface Ticket {
  id: UUID;
  tenantId: UUID;
  number: number;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  type: TicketType;
  reporter: PublicUser;
  assignee?: PublicUser | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  resolvedAt?: ISODateString | null;
  closedAt?: ISODateString | null;
  dueDate?: ISODateString | null;
  tags?: string[];
}

export interface CreateTicketRequest {
  title: string;
  description: string;
  priority?: TicketPriority;
  type?: TicketType;
  assigneeId?: UUID | null;
  dueDate?: ISODateString | null;
  tags?: string[];
}

export interface UpdateTicketRequest {
  title?: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  type?: TicketType;
  assigneeId?: UUID | null;
  dueDate?: ISODateString | null;
  tags?: string[];
}

export interface TicketFilters {
  status?: TicketStatus[];
  priority?: TicketPriority[];
  type?: TicketType[];
  assigneeId?: UUID;
  reporterId?: UUID;
  search?: string;
}
