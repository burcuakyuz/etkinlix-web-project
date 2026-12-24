
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface UserInterestsResponse {
  success: boolean;
  data: {
    category_ids: number[];
  };
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserInterestsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000';

  private getAuthHeaders(): HttpHeaders {
    const token = sessionStorage.getItem('etkinlix_token');

    return new HttpHeaders({
      Authorization: `Bearer ${token ?? ''}`
    });
  }

  // Kullanıcının kayıtlı ilgi alanlarını getirir
  getMyInterests(): Observable<UserInterestsResponse> {
    return this.http.get<UserInterestsResponse>(
      `${this.apiUrl}/users/me/interests`,
      {
        headers: this.getAuthHeaders()
      }
    );
  }

  // Seçilen kategorileri kaydeder
  saveMyInterests(
    categoryIds: number[]
  ): Observable<UserInterestsResponse> {
    return this.http.put<UserInterestsResponse>(
      `${this.apiUrl}/users/me/interests`,
      {
        category_ids: categoryIds
      },
      {
        headers: this.getAuthHeaders()
      }
    );
  }
}
