import { Injectable } from '@angular/core';
import type { AuthTokens } from '@ticket-system/shared';

const ACCESS_KEY = 'ts.access';
const REFRESH_KEY = 'ts.refresh';
const EXPIRES_KEY = 'ts.expires';

/**
 * Storing tokens in localStorage is a deliberate trade-off for an iteration-5
 * spike: it works for SPA + multi-tab without a same-origin cookie strategy.
 * Production hardening: move to httpOnly cookies w/ CSRF tokens, set short
 * access lifetimes (15 min, matches API), and gate refresh through a
 * /auth/refresh endpoint that reads the cookie.
 */
@Injectable({ providedIn: 'root' })
export class AuthStorageService {
  get accessToken(): string | null {
    return safe(() => localStorage.getItem(ACCESS_KEY));
  }
  get refreshToken(): string | null {
    return safe(() => localStorage.getItem(REFRESH_KEY));
  }
  get expiresAtMs(): number | null {
    const raw = safe(() => localStorage.getItem(EXPIRES_KEY));
    return raw ? Number.parseInt(raw, 10) : null;
  }

  save(tokens: AuthTokens): void {
    safe(() => {
      localStorage.setItem(ACCESS_KEY, tokens.accessToken);
      localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
      localStorage.setItem(EXPIRES_KEY, String(Date.now() + tokens.expiresIn * 1000));
    });
  }

  clear(): void {
    safe(() => {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
      localStorage.removeItem(EXPIRES_KEY);
    });
  }

  isAccessTokenLikelyValid(): boolean {
    const exp = this.expiresAtMs;
    return !!this.accessToken && !!exp && exp - 5_000 > Date.now();
  }
}

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}
