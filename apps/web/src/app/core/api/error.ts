import { HttpErrorResponse } from '@angular/common/http';

export function formatApiError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { message?: string | string[] } | null;
    if (body?.message) {
      return Array.isArray(body.message) ? body.message.join('; ') : body.message;
    }
    if (err.status === 0) return 'Cannot reach the server. Please check your connection.';
    return `Request failed (${err.status}).`;
  }
  if (err instanceof Error) return err.message;
  return 'Unexpected error.';
}
