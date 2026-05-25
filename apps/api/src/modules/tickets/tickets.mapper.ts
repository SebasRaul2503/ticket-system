import type { Ticket, Comment } from '@ticket-system/shared';
import { TicketEntity } from './entities/ticket.entity';
import { CommentEntity } from './entities/comment.entity';
import type { UserEntity } from '../users/entities/user.entity';

function publicUser(u: UserEntity | null | undefined): Ticket['reporter'] | null {
  if (!u) return null;
  return { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName };
}

export function toTicketDto(t: TicketEntity): Ticket {
  return {
    id: t.id,
    tenantId: t.tenantId,
    number: t.number,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    type: t.type,
    reporter: publicUser(t.reporter)!,
    assignee: publicUser(t.assignee ?? null),
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    resolvedAt: t.resolvedAt?.toISOString() ?? null,
    closedAt: t.closedAt?.toISOString() ?? null,
    dueDate: t.dueDate?.toISOString() ?? null,
    tags: t.tags,
  };
}

export function toCommentDto(c: CommentEntity): Comment {
  return {
    id: c.id,
    ticketId: c.ticketId,
    author: publicUser(c.author)!,
    body: c.body,
    isInternal: c.isInternal,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}
