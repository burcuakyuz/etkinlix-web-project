
import {
  Injectable,
  inject,
  signal,
  PLATFORM_ID,
  afterNextRender
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap, throwError } from 'rxjs';

export interface RegisterData {
  name: string;
  surname: string;
  email: string;
  phone: string;
  password: string;
}

export interface AuthUser {
  user_id: number;
  name: string;
  surname: string;
  email: string;
  role: 'ADMIN' | 'PARTICIPANT';
}

export interface LoginResponse {
  message: string;
  token: string;
  user: AuthUser;
}

@Injectable({
  providedIn: 'root'
})
export class Auth {

  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly apiUrl = 'http://localhost:3000';

  readonly currentUser = signal<AuthUser | null>(null);

  constructor() {
    // Sayfa yenilendiğinde tarayıcıdaki oturumu geri yükler.
    afterNextRender(() => {
      this.restoreSession();
    });
  }

  private getStoredUser(): AuthUser | null {

    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    const token = sessionStorage.getItem('etkinlix_token');
    const storedUser = sessionStorage.getItem('etkinlix_user');

    if (!token || !storedUser) {
      return null;
    }

    try {
      const user = JSON.parse(storedUser) as AuthUser;

      if (!user.user_id || !user.email) {
        return null;
      }

      return user;
    } catch {
      return null;
    }
  }

  restoreSession(): void {
    this.currentUser.set(this.getStoredUser());
  }

  register(userData: RegisterData): Observable<unknown> {
    return this.http.post(
      `${this.apiUrl}/signup`,
      userData
    );
  }

  login(
    email: string,
    password: string
  ): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.apiUrl}/login`,
      { email, password }
    );
  }

  setSession(token: string, user: AuthUser): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    sessionStorage.setItem('etkinlix_token', token);
    sessionStorage.setItem(
      'etkinlix_user',
      JSON.stringify(user)
    );

    this.currentUser.set(user);
  }

  
  private clearSession(): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem('etkinlix_token');
      sessionStorage.removeItem('etkinlix_user');
    }

    this.currentUser.set(null);
  }

  logout(): Observable<{ success: boolean; message: string }> {
    const token = isPlatformBrowser(this.platformId)
      ? sessionStorage.getItem('etkinlix_token')
      : null;

    if (!token) {
      return throwError(() => new Error('Oturum bilgisi bulunamadı.'));
    }

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.post<{ success: boolean; message: string }>(
      `${this.apiUrl}/logout`,
      {},
      { headers }
    ).pipe(
      tap(() => this.clearSession())
    );
  }
}
