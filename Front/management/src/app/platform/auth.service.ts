import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PublicUser {
  userId: string;
  username: string;
  email: string;
  displayNameAr: string;
  role: string;
  roleLabelAr: string;
  portal: 'student' | 'management';
  isSyntheticDemo: boolean;
}

export interface ApiReadiness {
  status: string;
  database: string;
  mongoVersion?: string | null;
  replicaSet?: string | null;
}

const TOKEN_KEY = 'portal_management_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly user = signal<PublicUser | null>(null);
  readonly readiness = signal<ApiReadiness | null>(null);
  readonly initialized = signal(false);

  private getToken(): string | null {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private authHeaders(): HttpHeaders {
    const token = this.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  async checkReadiness(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<ApiReadiness>(`${environment.apiBaseUrl}/health/ready`));
      this.readiness.set(res);
    } catch {
      this.readiness.set({ status: 'unavailable', database: 'disconnected' });
    }
  }

  async restoreSession(): Promise<PublicUser | null> {
    const token = this.getToken();
    if (!token) {
      this.user.set(null);
      this.initialized.set(true);
      return null;
    }
    try {
      const me = await firstValueFrom(
        this.http.get<PublicUser>(`${environment.apiBaseUrl}/auth/me`, { headers: this.authHeaders() }),
      );
      this.user.set(me);
      this.initialized.set(true);
      return me;
    } catch {
      sessionStorage.removeItem(TOKEN_KEY);
      this.user.set(null);
      this.initialized.set(true);
      return null;
    }
  }

  async login(username: string, password: string): Promise<PublicUser> {
    const res = await firstValueFrom(
      this.http.post<{ token: string; user: PublicUser }>(`${environment.apiBaseUrl}/auth/login`, {
        username,
        password,
        portal: 'management',
      }),
    );
    sessionStorage.setItem(TOKEN_KEY, res.token);
    this.user.set(res.user);
    this.initialized.set(true);
    return res.user;
  }

  async logout(): Promise<void> {
    try {
      if (this.getToken()) {
        await firstValueFrom(
          this.http.post(`${environment.apiBaseUrl}/auth/logout`, {}, { headers: this.authHeaders() }),
        );
      }
    } finally {
      sessionStorage.removeItem(TOKEN_KEY);
      this.user.set(null);
    }
  }
}
