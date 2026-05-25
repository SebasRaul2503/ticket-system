import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'ts-landing',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Multi-tenant ticket management, built for teams that ship.</h1>
      <p class="lead">
        Roles, permissions, SLAs and audit trails out of the box. Start in seconds.
      </p>
      <div class="cta">
        <a class="primary" routerLink="/register">Create a workspace</a>
        <a class="ghost" routerLink="/login">Sign in</a>
      </div>
    </main>
  `,
  styles: [
    `
      main {
        max-width: 760px;
        margin: 12vh auto;
        padding: 0 var(--space-6);
        text-align: center;
      }
      h1 {
        font-size: 2.5rem;
        line-height: 1.15;
        margin: 0 0 var(--space-3);
      }
      .lead {
        color: var(--color-text-muted);
        font-size: 1.1rem;
        margin: 0 0 var(--space-8);
      }
      .cta { display: flex; gap: var(--space-3); justify-content: center; }
      a.primary,
      a.ghost {
        padding: 12px 20px;
        border-radius: var(--radius-md);
        font-weight: 600;
      }
      a.primary {
        background: var(--color-primary);
        color: white;
      }
      a.primary:hover { background: var(--color-primary-hover); }
      a.ghost {
        background: transparent;
        border: 1px solid var(--color-border);
        color: var(--color-text);
      }
      a.ghost:hover { background: var(--color-surface); }
    `,
  ],
})
export class LandingComponent {}
