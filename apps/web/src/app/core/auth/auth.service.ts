import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type {
  AuthResponse,
  LoginRequest,
  Permission,
  PublicUser,
  RegisterTenantRequest,
  Tenant,
} from '@ticket-system/shared';
import { API_CONFIG } from '../api/api.config';
import { AuthStorageService } from './auth-storage.service';

interface MeResponse {
  user: PublicUser;
  tenant: Tenant;
  roles: string[];
  permissions: Permission[];
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);
  private readonly storage = inject(AuthStorageService);

  private readonly _user = signal<PublicUser | null>(null);
  private readonly _tenant = signal<Tenant | null>(null);
  private readonly _permissions = signal<Permission[]>([]);
  private readonly _roles = signal<string[]>([]);
  private readonly _loading = signal(false);

  readonly user = this._user.asReadonly();
  readonly tenant = this._tenant.asReadonly();
  readonly permissions = this._permissions.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly loading = this._loading.asReadonly();

  hasPermission(perm: Permission): boolean {
    return this._permissions().includes(perm);
  }

  async login(req: LoginRequest): Promise<void> {
    this._loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.config.baseUrl}/auth/login`, req),
      );
      this.applyAuthResponse(res);
    } finally {
      this._loading.set(false);
    }
  }

  async registerTenant(req: RegisterTenantRequest): Promise<void> {
    this._loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.config.baseUrl}/auth/register-tenant`, req),
      );
      this.applyAuthResponse(res);
    } finally {
      this._loading.set(false);
    }
  }

  async logout(): Promise<void> {
    const refreshToken = this.storage.refreshToken;
    this._user.set(null);
    this._tenant.set(null);
    this._permissions.set([]);
    this._roles.set([]);
    this.storage.clear();
    if (refreshToken) {
      try {
        await firstValueFrom(
          this.http.post<void>(`${this.config.baseUrl}/auth/logout`, { refreshToken }),
        );
      } catch {
        // Logout is idempotent; ignore.
      }
    }
  }

  async loadCurrentUser(): Promise<boolean> {
    if (!this.storage.accessToken) return false;
    try {
      const me = await firstValueFrom(
        this.http.get<MeResponse>(`${this.config.baseUrl}/auth/me`),
      );
      this._user.set(me.user);
      this._tenant.set(me.tenant);
      this._roles.set(me.roles);
      this._permissions.set(me.permissions);
      return true;
    } catch {
      this.storage.clear();
      this._user.set(null);
      this._tenant.set(null);
      this._permissions.set([]);
      this._roles.set([]);
      return false;
    }
  }

  private applyAuthResponse(res: AuthResponse): void {
    this.storage.save(res.tokens);
    this._user.set(res.user);
    this._tenant.set(res.tenant);
  }
}
