import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'ts-app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <div class="brand">
        <span class="logo" aria-hidden="true">●</span>
        <strong>Ticket System</strong>
        @if (auth.tenant(); as t) { <span class="tenant">/ {{ t.name }}</span> }
      </div>
      <nav>
        <a routerLink="/tickets" routerLinkActive="active">Tickets</a>
      </nav>
      <div class="user">
        @if (auth.user(); as u) {
          <span>{{ u.firstName }} {{ u.lastName }}</span>
          <button class="link" type="button" (click)="logout()">Sign out</button>
        }
      </div>
    </header>
    <main><router-outlet /></main>
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; }
      header {
        display: flex; align-items: center; gap: var(--space-6);
        padding: var(--space-3) var(--space-6);
        background: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
        position: sticky; top: 0; z-index: 10;
      }
      .brand { display: flex; align-items: center; gap: var(--space-2); }
      .brand .logo { color: var(--color-primary); font-size: 1.2rem; }
      .brand .tenant { color: var(--color-text-muted); margin-left: var(--space-2); font-weight: 500; }
      nav { display: flex; gap: var(--space-4); }
      nav a {
        color: var(--color-text-muted);
        padding: var(--space-1) var(--space-2);
        border-radius: var(--radius-sm);
      }
      nav a.active { color: var(--color-text); background: var(--color-surface-alt); }
      .user {
        margin-left: auto;
        display: flex; align-items: center; gap: var(--space-3);
        color: var(--color-text-muted);
      }
      button.link {
        background: none; border: none; color: var(--color-primary); cursor: pointer;
        padding: 0; font: inherit;
      }
      main { padding: var(--space-6); max-width: 1200px; margin: 0 auto; }
    `,
  ],
})
export class AppShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
