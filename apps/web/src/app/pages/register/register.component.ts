import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { formatApiError } from '../../core/api/error';

@Component({
  selector: 'ts-register',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-card">
      <h1>Create a workspace</h1>
      <p class="muted">Spin up a new tenant in seconds.</p>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="grid-2">
          <label>
            <span>First name</span>
            <input type="text" formControlName="firstName" autocomplete="given-name" />
          </label>
          <label>
            <span>Last name</span>
            <input type="text" formControlName="lastName" autocomplete="family-name" />
          </label>
        </div>
        <label>
          <span>Workspace name</span>
          <input type="text" formControlName="tenantName" placeholder="Acme Corp" />
        </label>
        <label>
          <span>URL slug</span>
          <input type="text" formControlName="tenantSlug" placeholder="acme" />
          <small class="hint">lowercase letters, digits, hyphens. 2–64 chars.</small>
        </label>
        <label>
          <span>Email</span>
          <input type="email" formControlName="email" autocomplete="email" />
        </label>
        <label>
          <span>Password</span>
          <input type="password" formControlName="password" autocomplete="new-password" />
          <small class="hint">At least 12 chars with upper, lower, digit, symbol.</small>
        </label>
        @if (errorMessage(); as msg) {
          <p class="error">{{ msg }}</p>
        }
        <button type="submit" [disabled]="auth.loading() || form.invalid">
          {{ auth.loading() ? 'Creating…' : 'Create workspace' }}
        </button>
      </form>
      <p class="muted small">
        Already have a workspace? <a routerLink="/login">Sign in</a>
      </p>
    </section>
  `,
  styleUrl: '../login/auth.styles.scss',
  styles: [
    `
      .grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--space-3);
      }
      .hint {
        color: var(--color-text-muted);
        font-size: 0.75rem;
        margin-top: 2px;
      }
    `,
  ],
})
export class RegisterComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    tenantName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    tenantSlug: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(64),
        Validators.pattern(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/),
      ],
    ],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(12),
        Validators.pattern(/(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9])/),
      ],
    ],
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.auth.loading()) return;
    this.errorMessage.set(null);
    try {
      await this.auth.registerTenant(this.form.getRawValue());
      await this.router.navigateByUrl('/tickets');
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
    }
  }
}
