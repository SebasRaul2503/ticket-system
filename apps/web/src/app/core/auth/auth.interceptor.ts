import { HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, Observable, switchMap, throwError } from 'rxjs';
import { AuthStorageService } from './auth-storage.service';
import { API_CONFIG } from '../api/api.config';
import type { AuthResponse } from '@ticket-system/shared';

const AUTH_HEADER = 'Authorization';
let refreshInFlight: Promise<string | null> | null = null;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const storage = inject(AuthStorageService);
  const config = inject(API_CONFIG);

  const isApi = req.url.startsWith(config.baseUrl);
  const skipAuth = isAuthRoute(req.url, config.baseUrl);
  const authed = isApi && !skipAuth && storage.accessToken
    ? req.clone({ setHeaders: { [AUTH_HEADER]: `Bearer ${storage.accessToken}` } })
    : req;

  return next(authed).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        isApi &&
        !skipAuth &&
        storage.refreshToken
      ) {
        return tryRefreshAndRetry(req, next, storage, config.baseUrl);
      }
      return throwError(() => err);
    }),
  );
};

function isAuthRoute(url: string, base: string): boolean {
  return (
    url.startsWith(`${base}/auth/login`) ||
    url.startsWith(`${base}/auth/register-tenant`) ||
    url.startsWith(`${base}/auth/refresh`) ||
    url.startsWith(`${base}/auth/logout`)
  );
}

function tryRefreshAndRetry(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  storage: AuthStorageService,
  baseUrl: string,
): Observable<ReturnType<HttpHandlerFn> extends Observable<infer T> ? T : never> {
  if (!refreshInFlight) {
    refreshInFlight = refresh(storage, baseUrl).finally(() => {
      refreshInFlight = null;
    });
  }
  return from(refreshInFlight).pipe(
    switchMap((newToken) => {
      if (!newToken) {
        return throwError(() => new HttpErrorResponse({ status: 401 }));
      }
      const retried = req.clone({ setHeaders: { [AUTH_HEADER]: `Bearer ${newToken}` } });
      return next(retried);
    }),
  );
}

async function refresh(storage: AuthStorageService, baseUrl: string): Promise<string | null> {
  const refreshToken = storage.refreshToken;
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      storage.clear();
      return null;
    }
    const body = (await res.json()) as AuthResponse;
    storage.save(body.tokens);
    return body.tokens.accessToken;
  } catch {
    storage.clear();
    return null;
  }
}
