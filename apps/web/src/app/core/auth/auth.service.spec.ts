import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import type { AuthResponse, Permission, TenantPlan } from '@ticket-system/shared';
import { AuthService } from './auth.service';
import { AuthStorageService } from './auth-storage.service';
import { API_CONFIG } from '../api/api.config';

describe('AuthService', () => {
  let service: AuthService;
  let httpPost: jasmine.Spy;
  let httpGet: jasmine.Spy;
  const storage = {
    accessToken: null as string | null,
    refreshToken: null as string | null,
    save: jasmine.createSpy('save'),
    clear: jasmine.createSpy('clear'),
    isAccessTokenLikelyValid: () => false,
  };

  beforeEach(() => {
    storage.save.calls.reset();
    storage.clear.calls.reset();
    storage.accessToken = null;
    storage.refreshToken = null;

    httpPost = jasmine.createSpy('post');
    httpGet = jasmine.createSpy('get');
    const http = { post: httpPost, get: httpGet } as Partial<HttpClient>;

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: HttpClient, useValue: http },
        { provide: AuthStorageService, useValue: storage },
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1' } },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  function authResponse(): AuthResponse {
    return {
      user: { id: 'u1', email: 'u@t.test', firstName: 'A', lastName: 'B' },
      tenant: {
        id: 't1', name: 'Acme', slug: 'acme',
        plan: 'pro' as TenantPlan, isActive: true,
        createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
      },
      tokens: { accessToken: 'a', refreshToken: 'r', expiresIn: 900 },
    };
  }

  it('login stores tokens and exposes user via signal', async () => {
    httpPost.and.returnValue(of(authResponse()));
    await service.login({ email: 'u@t.test', password: 'GoodPwd!12345', tenantSlug: 'acme' });
    expect(storage.save).toHaveBeenCalled();
    expect(service.user()?.email).toBe('u@t.test');
    expect(service.tenant()?.slug).toBe('acme');
    expect(service.isAuthenticated()).toBe(true);
  });

  it('loadCurrentUser populates permissions from /auth/me', async () => {
    storage.accessToken = 'tok';
    httpGet.and.returnValue(
      of({
        user: { id: 'u1', email: 'u@t.test', firstName: 'A', lastName: 'B' },
        tenant: { id: 't1', name: 'A', slug: 'a', plan: 'free', isActive: true, createdAt: '', updatedAt: '' },
        roles: ['owner'],
        permissions: ['ticket:create' as Permission, 'ticket:read:all' as Permission],
      }),
    );
    const ok = await service.loadCurrentUser();
    expect(ok).toBe(true);
    expect(service.roles()).toEqual(['owner']);
    expect(service.hasPermission('ticket:create' as Permission)).toBe(true);
  });

  it('loadCurrentUser clears storage and returns false on 401', async () => {
    storage.accessToken = 'tok';
    httpGet.and.returnValue(throwError(() => ({ status: 401 })));
    const ok = await service.loadCurrentUser();
    expect(ok).toBe(false);
    expect(storage.clear).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('logout clears local state even if server call fails', async () => {
    httpPost.and.returnValue(throwError(() => new Error('network')));
    // Pre-populate state by mocking a successful login first
    httpPost.and.returnValue(of(authResponse()));
    await service.login({ email: 'u@t.test', password: 'GoodPwd!12345', tenantSlug: 'acme' });
    storage.refreshToken = 'r';
    httpPost.and.returnValue(throwError(() => new Error('boom')));
    await service.logout();
    expect(service.isAuthenticated()).toBe(false);
    expect(storage.clear).toHaveBeenCalled();
  });
});
