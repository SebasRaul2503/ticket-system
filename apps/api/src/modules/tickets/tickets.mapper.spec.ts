import { TicketPriority, TicketStatus, TicketType } from '@ticket-system/shared';
import { toCommentDto, toTicketDto } from './tickets.mapper';
import { TicketEntity } from './entities/ticket.entity';
import { CommentEntity } from './entities/comment.entity';

function buildTicket(over: Partial<TicketEntity> = {}): TicketEntity {
  return {
    id: 't-id',
    tenantId: 'ten-id',
    number: 7,
    title: 'X',
    description: 'Y',
    status: TicketStatus.OPEN,
    priority: TicketPriority.HIGH,
    type: TicketType.INCIDENT,
    reporter: {
      id: 'u1', email: 'r@t.test', firstName: 'R', lastName: 'X',
    } as never,
    reporterId: 'u1',
    assignee: {
      id: 'u2', email: 'a@t.test', firstName: 'A', lastName: 'Y',
    } as never,
    assigneeId: 'u2',
    tags: ['support'],
    dueDate: new Date('2026-06-01'),
    resolvedAt: null,
    closedAt: null,
    createdAt: new Date('2026-05-01'),
    updatedAt: new Date('2026-05-02'),
    deletedAt: null,
    version: 1,
    ...over,
  } as TicketEntity;
}

describe('tickets.mapper', () => {
  it('maps ticket to DTO with public user shape and ISO timestamps', () => {
    const out = toTicketDto(buildTicket());
    expect(out.id).toBe('t-id');
    expect(out.number).toBe(7);
    expect(out.reporter).toEqual({
      id: 'u1', email: 'r@t.test', firstName: 'R', lastName: 'X',
    });
    expect(out.assignee?.email).toBe('a@t.test');
    expect(out.createdAt).toBe('2026-05-01T00:00:00.000Z');
    expect(out.dueDate).toBe('2026-06-01T00:00:00.000Z');
    expect(out.resolvedAt).toBeNull();
  });

  it('maps ticket with no assignee', () => {
    const out = toTicketDto(buildTicket({ assignee: null, assigneeId: null }));
    expect(out.assignee).toBeNull();
  });

  it('maps comment to DTO with author + ISO timestamps', () => {
    const c: CommentEntity = {
      id: 'c1',
      tenantId: 'ten-id',
      ticketId: 't-id',
      authorId: 'u1',
      author: { id: 'u1', email: 'r@t.test', firstName: 'R', lastName: 'X' } as never,
      body: 'hi',
      isInternal: false,
      ticket: {} as never,
      createdAt: new Date('2026-05-01'),
      updatedAt: new Date('2026-05-01'),
      deletedAt: null,
      version: 1,
    } as CommentEntity;
    const out = toCommentDto(c);
    expect(out.id).toBe('c1');
    expect(out.body).toBe('hi');
    expect(out.author.email).toBe('r@t.test');
    expect(out.createdAt).toBe('2026-05-01T00:00:00.000Z');
  });
});
