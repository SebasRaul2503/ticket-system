import { ChangeDetectionStrategy, Component, inject, Input, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  Permission,
  TicketStatus,
  type Comment,
  type Ticket,
  type UpdateTicketRequest,
} from '@ticket-system/shared';
import { TicketsApiService } from '../../core/api/tickets.service';
import { AuthService } from '../../core/auth/auth.service';
import { formatApiError } from '../../core/api/error';

@Component({
  selector: 'ts-ticket-detail',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/tickets" class="back">← Back to tickets</a>

    @if (errorMessage(); as msg) { <p class="error">{{ msg }}</p> }

    @if (ticket(); as t) {
      <article class="ticket">
        <header>
          <span class="num">#{{ t.number }}</span>
          <h1>{{ t.title }}</h1>
          <div class="meta">
            <span class="badge status-{{ t.status }}">{{ t.status }}</span>
            <span class="badge prio-{{ t.priority }}">{{ t.priority }}</span>
            <span class="badge type">{{ t.type }}</span>
            <span class="muted">·</span>
            <span class="muted">opened by {{ t.reporter.firstName }} {{ t.reporter.lastName }}</span>
            <span class="muted">{{ t.createdAt | date: 'medium' }}</span>
          </div>
        </header>

        <p class="description">{{ t.description }}</p>

        @if (canUpdate(t)) {
          <section class="actions">
            <label>
              <span>Status</span>
              <select [(ngModel)]="nextStatus" (change)="updateStatus()">
                @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
              </select>
            </label>
          </section>
        }
      </article>

      <section class="comments">
        <h2>Comments ({{ comments().length }})</h2>

        @for (c of comments(); track c.id) {
          <article class="comment" [class.internal]="c.isInternal">
            <header>
              <strong>{{ c.author.firstName }} {{ c.author.lastName }}</strong>
              <span class="muted">{{ c.createdAt | date: 'medium' }}</span>
              @if (c.isInternal) { <span class="badge internal">internal</span> }
            </header>
            <p>{{ c.body }}</p>
          </article>
        } @empty {
          <p class="muted">No comments yet.</p>
        }

        @if (canComment()) {
          <form class="new-comment" (ngSubmit)="postComment()">
            <textarea
              rows="3"
              [(ngModel)]="commentBody"
              name="body"
              placeholder="Write a comment…"
              [disabled]="posting()"
            ></textarea>
            @if (canPostInternal()) {
              <label class="internal-toggle">
                <input type="checkbox" [(ngModel)]="commentInternal" name="internal" />
                <span>Internal note</span>
              </label>
            }
            <button type="submit" [disabled]="posting() || !commentBody.trim()">
              {{ posting() ? 'Posting…' : 'Post comment' }}
            </button>
          </form>
        }
      </section>
    } @else if (!errorMessage()) {
      <p class="muted">Loading…</p>
    }
  `,
  styleUrl: './ticket-detail.styles.scss',
})
export class TicketDetailComponent implements OnInit {
  private readonly api = inject(TicketsApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  @Input() id!: string;

  protected readonly ticket = signal<Ticket | null>(null);
  protected readonly comments = signal<Comment[]>([]);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly posting = signal(false);
  protected readonly statuses = Object.values(TicketStatus);

  protected nextStatus: TicketStatus = TicketStatus.OPEN;
  protected commentBody = '';
  protected commentInternal = false;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.errorMessage.set(null);
    try {
      const [t, comments] = await Promise.all([this.api.get(this.id), this.api.listComments(this.id)]);
      this.ticket.set(t);
      this.nextStatus = t.status;
      this.comments.set(comments);
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
    }
  }

  canUpdate(t: Ticket): boolean {
    return (
      this.auth.hasPermission(Permission.TICKET_UPDATE_ALL) ||
      (this.auth.hasPermission(Permission.TICKET_UPDATE_ASSIGNED) &&
        t.assignee?.id === this.auth.user()?.id)
    );
  }

  canComment(): boolean {
    return this.auth.hasPermission(Permission.COMMENT_CREATE);
  }

  canPostInternal(): boolean {
    return this.auth.hasPermission(Permission.COMMENT_INTERNAL);
  }

  async updateStatus(): Promise<void> {
    const t = this.ticket();
    if (!t || this.nextStatus === t.status) return;
    this.errorMessage.set(null);
    try {
      const updated = await this.api.update(t.id, { status: this.nextStatus } as UpdateTicketRequest);
      this.ticket.set(updated);
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
      this.nextStatus = t.status;
    }
  }

  async postComment(): Promise<void> {
    if (!this.commentBody.trim()) return;
    this.posting.set(true);
    this.errorMessage.set(null);
    try {
      const created = await this.api.addComment(this.id, {
        body: this.commentBody.trim(),
        isInternal: this.canPostInternal() ? this.commentInternal : false,
      });
      this.comments.update((cs) => [...cs, created]);
      this.commentBody = '';
      this.commentInternal = false;
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
    } finally {
      this.posting.set(false);
    }
  }

  // Unused: appease the lint until iteration adds delete from detail
  protected goBack(): void {
    void this.router.navigateByUrl('/tickets');
  }
}
