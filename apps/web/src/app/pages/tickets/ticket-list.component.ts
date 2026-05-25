import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  Permission,
  TicketPriority,
  TicketStatus,
  type Ticket,
} from '@ticket-system/shared';
import { TicketsApiService } from '../../core/api/tickets.service';
import { AuthService } from '../../core/auth/auth.service';
import { formatApiError } from '../../core/api/error';

@Component({
  selector: 'ts-ticket-list',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <h1>Tickets</h1>
      @if (canCreate()) {
        <a class="primary" routerLink="/tickets/new">+ New ticket</a>
      }
    </header>

    <section class="filters">
      <input
        type="search"
        placeholder="Search title or description…"
        [(ngModel)]="search"
        (keydown.enter)="reload()"
      />
      <select [(ngModel)]="statusFilter" (change)="reload()">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
      </select>
      <select [(ngModel)]="priorityFilter" (change)="reload()">
        <option value="">All priorities</option>
        @for (p of priorities; track p) { <option [value]="p">{{ p }}</option> }
      </select>
      <button type="button" (click)="reload()" [disabled]="loading()">Apply</button>
    </section>

    @if (errorMessage(); as msg) {
      <p class="error">{{ msg }}</p>
    }

    <table class="tickets" role="table">
      <thead>
        <tr>
          <th>#</th><th>Title</th><th>Status</th><th>Priority</th><th>Assignee</th><th>Updated</th>
        </tr>
      </thead>
      <tbody>
        @if (loading()) {
          <tr><td colspan="6" class="muted">Loading…</td></tr>
        } @else if (tickets().length === 0) {
          <tr><td colspan="6" class="muted">No tickets match these filters.</td></tr>
        } @else {
          @for (t of tickets(); track t.id) {
            <tr [routerLink]="['/tickets', t.id]">
              <td class="num">#{{ t.number }}</td>
              <td>{{ t.title }}</td>
              <td><span class="badge status-{{ t.status }}">{{ t.status }}</span></td>
              <td><span class="badge prio-{{ t.priority }}">{{ t.priority }}</span></td>
              <td>{{ t.assignee ? (t.assignee.firstName + ' ' + t.assignee.lastName) : '—' }}</td>
              <td class="muted">{{ t.updatedAt | date: 'medium' }}</td>
            </tr>
          }
        }
      </tbody>
    </table>

    @if (totalPages() > 1) {
      <footer class="pager">
        <button (click)="prevPage()" [disabled]="page() === 1 || loading()">Previous</button>
        <span class="muted">Page {{ page() }} of {{ totalPages() }} · {{ total() }} total</span>
        <button (click)="nextPage()" [disabled]="page() === totalPages() || loading()">Next</button>
      </footer>
    }
  `,
  styleUrl: './ticket-list.styles.scss',
})
export class TicketListComponent implements OnInit {
  private readonly api = inject(TicketsApiService);
  private readonly auth = inject(AuthService);

  protected readonly statuses = Object.values(TicketStatus);
  protected readonly priorities = Object.values(TicketPriority);

  protected search = '';
  protected statusFilter: '' | TicketStatus = '';
  protected priorityFilter: '' | TicketPriority = '';

  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly loading = signal(false);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly errorMessage = signal<string | null>(null);
  private readonly pageSize = 20;

  ngOnInit(): void {
    void this.reload();
  }

  canCreate(): boolean {
    return this.auth.hasPermission(Permission.TICKET_CREATE);
  }

  async reload(page = 1): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.page.set(page);
    try {
      const res = await this.api.list({
        search: this.search || undefined,
        status: this.statusFilter ? [this.statusFilter] : undefined,
        priority: this.priorityFilter ? [this.priorityFilter] : undefined,
        page,
        pageSize: this.pageSize,
        sortBy: 'updatedAt',
        sortOrder: 'DESC',
      });
      this.tickets.set(res.items);
      this.total.set(res.total);
      this.totalPages.set(Math.max(res.totalPages, 1));
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
    } finally {
      this.loading.set(false);
    }
  }

  prevPage(): void {
    if (this.page() > 1) void this.reload(this.page() - 1);
  }
  nextPage(): void {
    if (this.page() < this.totalPages()) void this.reload(this.page() + 1);
  }
}
