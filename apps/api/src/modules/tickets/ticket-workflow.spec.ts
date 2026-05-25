import { TicketStatus } from '@ticket-system/shared';
import { allowedTransitionsFrom, canTransition } from './ticket-workflow';

describe('Ticket workflow', () => {
  it('open → in_progress allowed', () => {
    expect(canTransition(TicketStatus.OPEN, TicketStatus.IN_PROGRESS)).toBe(true);
  });

  it('open → pending NOT allowed', () => {
    expect(canTransition(TicketStatus.OPEN, TicketStatus.PENDING)).toBe(false);
  });

  it('closed is terminal — no outgoing transitions', () => {
    expect(allowedTransitionsFrom(TicketStatus.CLOSED)).toEqual([]);
    expect(canTransition(TicketStatus.CLOSED, TicketStatus.OPEN)).toBe(false);
    expect(canTransition(TicketStatus.CLOSED, TicketStatus.IN_PROGRESS)).toBe(false);
  });

  it('resolved → closed and resolved → in_progress allowed', () => {
    expect(canTransition(TicketStatus.RESOLVED, TicketStatus.CLOSED)).toBe(true);
    expect(canTransition(TicketStatus.RESOLVED, TicketStatus.IN_PROGRESS)).toBe(true);
  });

  it('cancelled → open allowed (re-open path)', () => {
    expect(canTransition(TicketStatus.CANCELLED, TicketStatus.OPEN)).toBe(true);
  });

  it('same-status is a no-op (allowed)', () => {
    expect(canTransition(TicketStatus.OPEN, TicketStatus.OPEN)).toBe(true);
  });
});
