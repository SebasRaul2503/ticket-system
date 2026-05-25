import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ts-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Ticket System</h1>
      <p>Multi-tenant ticket management SaaS — foundation iteration online.</p>
      <p class="muted">
        API status: <a href="/api/v1/health" target="_blank" rel="noreferrer">/api/v1/health</a>
      </p>
      <p class="muted">
        API docs: <a href="/api/docs" target="_blank" rel="noreferrer">/api/docs</a>
      </p>
    </main>
  `,
  styles: [
    `
      main {
        max-width: 720px;
        margin: 10vh auto;
        padding: 0 var(--space-6);
      }
      h1 {
        font-size: 2.5rem;
        margin: 0 0 var(--space-3);
      }
      p {
        line-height: 1.6;
      }
      .muted {
        color: var(--color-text-muted);
      }
    `,
  ],
})
export class LandingComponent {}
