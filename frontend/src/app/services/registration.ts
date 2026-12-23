
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';


export interface Registration {
  registration_id: number;
  event_id: number;
  ticket_id: number;
  quantity: number;
  registration_date: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';

  event?: {
    event_id: number;
    title: string;
    event_date: string;
  };

  ticket?: {
    ticket_id: number;
    ticket_type: string;
    price: number | string;
  };

  payments?: {
    payment_id: number;
    status: string;
    amount: number | string;
    refunded_at: string | null;
  }[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class RegistrationService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000/events';


private authHeaders(): HttpHeaders {
  // SSR sırasında sessionStorage kullanılamaz.
  const token = typeof sessionStorage !== 'undefined'
    ? sessionStorage.getItem('etkinlix_token')
    : null;

  return new HttpHeaders({
    Authorization: `Bearer ${token ?? ''}`
  });
}


  // Etkinliğe kayıt oluşturma
  
register(
  eventId: number,
  ticketId: number,
  quantity: number = 1
): Observable<ApiResponse<Registration>> {
  return this.http.post<ApiResponse<Registration>>(
    `${this.apiUrl}/${eventId}/registrations`,
    {
      ticket_id: ticketId,
      quantity: quantity
    },
    { headers: this.authHeaders() }
  );
}

  // Kullanıcının kendi etkinlik kayıtlarını listeleme
  getMyRegistrations(): Observable<ApiResponse<Registration[]>> {
    return this.http.get<ApiResponse<Registration[]>>(
      `${this.apiUrl}/registrations/me`,
      { headers: this.authHeaders() }
    );
  }

  // Katılım kaydını iptal etme
  cancelRegistration(
    eventId: number,
    registrationId: number
  ): Observable<ApiResponse<Registration>> {
    return this.http.patch<ApiResponse<Registration>>(
      `${this.apiUrl}/${eventId}/registrations/${registrationId}/cancel`,
      {},
      { headers: this.authHeaders() }
    );
  }
}
