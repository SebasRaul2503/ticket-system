import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TicketPriority, TicketType } from '@ticket-system/shared';
import { TicketsApiService } from '../../core/api/tickets.service';
import { formatApiError } from '../../core/api/error';

@Component({
  selector: 'ts-ticket-create',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/tickets" class="back">← Cancel</a>
    <section class="card">
      <h1>New ticket</h1>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>
          <span>Title</span>
          <input type="text" formControlName="title" maxlength="200" />
        </label>
        <label>
          <span>Description</span>
          <textarea rows="6" formControlName="description"></textarea>
        </label>
        <div class="row">
          <label>
            <span>Priority</span>
            <select formControlName="priority">
              @for (p of priorities; track p) { <option [value]="p">{{ p }}</option> }
            </select>
          </label>
          <label>
            <span>Type</span>
            <select formControlName="type">
              @for (t of types; track t) { <option [value]="t">{{ t }}</option> }
            </select>
          </label>
        </div>
        @if (errorMessage(); as msg) { <p class="error">{{ msg }}</p> }
        <div class="footer">
          <a routerLink="/tickets" class="ghost">Cancel</a>
          <button type="submit" [disabled]="submitting() || form.invalid">
            {{ submitting() ? 'Creating…' : 'Create ticket' }}
          </button>
        </div>
      </form>
    </section>
  `,
  styles: [
    `
      :host { display: block; max-width: 720px; margin: 0 auto; }
      .back { color: var(--color-text-muted); display: inline-block; margin-bottom: var(--space-4); }
      .card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: var(--space-6); }
      h1 { margin: 0 0 var(--space-4); font-size: 1.4rem; }
      form { display: flex; flex-direction: column; gap: var(--space-4); }
      label { display: flex; flex-direction: column; gap: var(--space-2); }
      label > span { font-size: 0.8rem; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
      input, textarea, select {
        background: var(--color-surface-alt);
        border: 1px solid var(--color-border);
        color: var(--color-text);
        border-radius: var(--radius-md);
        padding: 10px 12px;
        font: inherit;
      }
      .row { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
      .footer { display: flex; justify-content: flex-end; gap: var(--space-2); margin-top: var(--space-2); }
      .footer button {
        background: var(--color-primary); color: white;
        padding: 10px 18px; border-radius: var(--radius-md); border: none; cursor: pointer; font-weight: 600;
      }
      .footer .ghost {
        background: transparent; border: 1px solid var(--color-border);
        padding: 10px 18px; border-radius: var(--radius-md); color: var(--color-text);
      }
      .footer button:disabled { opacity: 0.6; cursor: not-allowed; }
      .error { color: var(--color-danger); margin: 0; }
    `,
  ],
})
export class TicketCreateComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(TicketsApiService);
  private readonly router = inject(Router);

  protected readonly priorities = Object.values(TicketPriority);
  protected readonly types = Object.values(TicketType);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.minLength(1)]],
    priority: [TicketPriority.MEDIUM as TicketPriority, [Validators.required]],
    type: [TicketType.REQUEST as TicketType, [Validators.required]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    this.errorMessage.set(null);
    try {
      const created = await this.api.create(this.form.getRawValue());
      await this.router.navigate(['/tickets', created.id]);
    } catch (err) {
      this.errorMessage.set(formatApiError(err));
    } finally {
      this.submitting.set(false);
    }
  }
}
