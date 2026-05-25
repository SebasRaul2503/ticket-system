import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { formatApiError } from '../../core/api/error';

@Component({
  selector: 'ts-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-card">
      <h1>Sign in</h1>
      <p class="muted">Welcome back.</p>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>
          <span>Tenant</span>
          <input type="text" formControlName="tenantSlug" autocomplete="organization"
                 placeholder="acme" />
        </label>
        <label>
          <span>Email</span>
          <input type="email" formControlName="email" autocomplete="email"
                 placeholder="you@company.com" />
        </label>
        <label>
          <span>Password</span>
          <input type="password" formControlName="password" autocomplete="current-password" />
        </label>
        @if (errorMessage(); as msg) {
          <p class="error">{{ msg }}</p>
        }
        <button type="submit" [disabled]="auth.loading() || form.invalid">
          {{ auth.loading() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
      <p class="muted small">
        New here? <a routerLink="/register">Create a tenant</a>
      </p>
    </section>
  `,
  styleUrl: './auth.styles.scss',
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    tenantSlug: ['', [Validators.required, Validators.pattern(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.auth.loading()) return;
    this.errorMessage.set(null);
    try {
      await this.auth.login(this.form.getRawValue());
      const redirect = this.route.snapshot.queryParamMap.get('redirect') ?? '/tickets';
      await this.router.navigateByUrl(redirect);
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
    }
  }
}
