
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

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
  private http = inject(HttpClient);

  private apiUrl = 'http://localhost:3000';

 
currentUser = signal<AuthUser | null>(this.getStoredUser());

private getStoredUser(): AuthUser | null {
  if (typeof sessionStorage === 'undefined') {
    return null;
  }

  const storedUser = sessionStorage.getItem('etkinlix_user');
  const token = sessionStorage.getItem('etkinlix_token');

  if (!storedUser || !token) {
    return null;
  }

  try {
    return JSON.parse(storedUser) as AuthUser;
  } catch {
    return null;
  }
}


  register(userData: RegisterData): Observable<unknown> {
    return this.http.post(
      `${this.apiUrl}/signup`,
      userData
    );
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.apiUrl}/login`,
      { email, password }
    );
  }

  setSession(token: string, user: AuthUser) {
    sessionStorage.setItem('etkinlix_token', token);
    sessionStorage.setItem('etkinlix_user', JSON.stringify(user));

    this.currentUser.set(user);
  }

  logout() {
    sessionStorage.removeItem('etkinlix_token');
    sessionStorage.removeItem('etkinlix_user');

    this.currentUser.set(null);
  }
}
