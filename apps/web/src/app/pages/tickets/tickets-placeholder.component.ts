import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Iteration 5 placeholder. The full ticketing UI ships in iteration 6.
 * For now this view confirms the auth flow + app-shell, and renders the
 * resolved tenant + role/permission set so the JWT plumbing is visible.
 */
@Component({
  selector: 'ts-tickets-placeholder',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Tickets</h1>
    <p class="muted">Coming up in iteration 6 — full list, filters, and detail views.</p>
    <section class="ctx">
      <h2>Signed in</h2>
      @if (auth.user(); as u) {
        <p>{{ u.firstName }} {{ u.lastName }} <span class="muted">({{ u.email }})</span></p>
      }
      @if (auth.tenant(); as t) {
        <p>Tenant: <strong>{{ t.name }}</strong> <span class="muted">/{{ t.slug }} · plan {{ t.plan }}</span></p>
      }
      <h3>Roles</h3>
      <ul class="chips">@for (r of auth.roles(); track r) { <li>{{ r }}</li> }</ul>
      <h3>Permissions</h3>
      <ul class="chips">@for (p of auth.permissions(); track p) { <li>{{ p }}</li> }</ul>
    </section>
  `,
  styles: [
    `
      .ctx {
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-lg);
        padding: var(--space-6);
        margin-top: var(--space-6);
      }
      .muted { color: var(--color-text-muted); }
      .chips {
        list-style: none; padding: 0; margin: var(--space-2) 0 var(--space-4);
        display: flex; flex-wrap: wrap; gap: var(--space-2);
      }
      .chips li {
        background: var(--color-surface-alt);
        border: 1px solid var(--color-border);
        border-radius: 999px;
        padding: 2px 10px;
        font-size: 0.8rem;
      }
      h2, h3 { margin-top: 0; }
    `,
  ],
})
export class TicketsPlaceholderComponent {
  protected readonly auth = inject(AuthService);
}
