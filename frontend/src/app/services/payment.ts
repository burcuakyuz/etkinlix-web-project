
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

// Backend'den dönen ödeme bilgileri
export interface Payment {
  registration_id: number;
  registration_status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  payment_id: number | null;
  payment_status: 'PENDING' | 'SUCCESS' | 'FAILED' | null;
  amount: number | string | null;
  refunded_at: string | null;
}

export interface PaymentResponse {
  success: boolean;
  data: Payment;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {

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


  // İlgili katılım kaydının ödeme durumunu getirir
  getPayment(
    eventId: number,
    registrationId: number
  ): Observable<PaymentResponse> {

    return this.http.get<PaymentResponse>(
      `${this.apiUrl}/${eventId}/registrations/${registrationId}/payment`,
      { headers: this.authHeaders() }
    );
  }

  // Bekleyen test ödemesini oluşturur
  startPayment(
    eventId: number,
    registrationId: number
  ): Observable<PaymentResponse> {

    return this.http.post<PaymentResponse>(
      `${this.apiUrl}/${eventId}/registrations/${registrationId}/payment`,
      {},
      { headers: this.authHeaders() }
    );
  }

  // Test ödemesini başarılı veya başarısız olarak sonuçlandırır
  simulatePayment(
    eventId: number,
    registrationId: number,
    outcome: 'SUCCESS' | 'FAILED'
  ): Observable<PaymentResponse> {

    return this.http.post<PaymentResponse>(
      `${this.apiUrl}/${eventId}/registrations/${registrationId}/payment/simulate`,
      { outcome },
      { headers: this.authHeaders() }
    );
  }
}
