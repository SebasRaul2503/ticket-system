import { TicketStatus } from '@ticket-system/shared';

/**
 * Canonical state machine for tickets. Customers and agents may follow it; the
 * service refuses transitions outside the allowed set.
 *
 *   open ──► in_progress ──► pending ──► resolved ──► closed
 *    │            │              │           │
 *    │            ▼              ▼           ▼
 *    └────────────────────────► cancelled (admin/owner)
 *
 * Any state can be re-opened back to `in_progress` (except `closed` which is terminal).
 */
const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  [TicketStatus.OPEN]: [
    TicketStatus.IN_PROGRESS,
    TicketStatus.RESOLVED,
    TicketStatus.CANCELLED,
  ],
  [TicketStatus.IN_PROGRESS]: [
    TicketStatus.OPEN,
    TicketStatus.PENDING,
    TicketStatus.RESOLVED,
    TicketStatus.CANCELLED,
  ],
  [TicketStatus.PENDING]: [
    TicketStatus.IN_PROGRESS,
    TicketStatus.RESOLVED,
    TicketStatus.CANCELLED,
  ],
  [TicketStatus.RESOLVED]: [TicketStatus.CLOSED, TicketStatus.IN_PROGRESS],
  [TicketStatus.CLOSED]: [],
  [TicketStatus.CANCELLED]: [TicketStatus.OPEN],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  if (from === to) return true;
  return TRANSITIONS[from].includes(to);
}

export function allowedTransitionsFrom(from: TicketStatus): TicketStatus[] {
  return TRANSITIONS[from];
}
