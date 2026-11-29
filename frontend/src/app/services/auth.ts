
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RegisterData {
  name: string;
  surname: string;
  email: string;
  phone: string;
  password: string;
}

@Injectable({
  providedIn: 'root'
})
export class Auth {
  private http = inject(HttpClient);

  private apiUrl = 'http://localhost:3000';

  register(userData: RegisterData): Observable<unknown> {
    return this.http.post(
      `${this.apiUrl}/signup`,
      userData
    );
  }
  login(email: string, password: string): Observable<unknown> {
  return this.http.post(`${this.apiUrl}/login`, {
    email,
    password
  });
}
}

