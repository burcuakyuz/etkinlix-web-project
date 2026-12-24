
import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface CancelEventResponse {
  success: boolean;
  message?: string;
  data: {
    event_id: number;
    status: 'CANCELLED';
    cancelled_registrations: number;
    refunded_payments: number;
    already_cancelled: boolean;
  };
}


export interface AdminTicket {
  ticket_id: number;
  event_id?: number;

  ticket_type: string;
  price: number;

  total_quantity: number | null;
  remaining_quantity: number;
}


export interface AdminEvent {
  event_id: number;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  capacity: number | null;
  status: string;
  organizer_id: number;
  category_id: number | null;
  location_id: number | null;
  is_outdoor: boolean;
  tickets?: PublicEventTicket[];
  Tickets?: AdminTicket[];
}


export interface PublicEventTicket {
  ticket_id: number;
  type: string;
  price: number;
  total_quantity: number;
  remaining: number;
}

export interface EventPayload {
  title: string;
  description: string;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  capacity: number | null;
  status: string;
  organizer_id: number;
  category_id: number | null;
  location_id: number | null;
  is_outdoor: boolean;

initial_ticket?: {
  ticket_type: string;
  price: number;
  total_quantity: number;
};

}

export interface AdminCategory {
  category_id: number;
  name: string;
}

export interface AdminLocation {
  location_id: number;
  name: string;
  city: string;
  address?: string | null;
  capacity?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface LocationPayload {
  name: string;
  city: string;
  address: string;
  capacity: number | null;
  latitude: number | null;
  longitude: number | null;
}

export interface TicketPayload {
  ticket_type: string;
  price: number;
  total_quantity: number;
}

export interface TicketUpdatePayload {
  price: number;
  total_quantity: number;
}

export interface DeleteResponse {
  success: boolean;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {

  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly apiUrl = 'http://localhost:3000';

  private authHeaders(): HttpHeaders {
    let token = '';

    if (isPlatformBrowser(this.platformId)) {
      token = sessionStorage.getItem('etkinlix_token') ?? '';
    }

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // ETKİNLİK YÖNETİMİ

  events(): Observable<ApiResponse<AdminEvent[]>> {
    return this.http.get<ApiResponse<AdminEvent[]>>(
      `${this.apiUrl}/events`
    );
  }

  event(eventId: number): Observable<ApiResponse<AdminEvent>> {
    return this.http.get<ApiResponse<AdminEvent>>(
      `${this.apiUrl}/events/${eventId}`
    );
  }

  createEvent(
    data: EventPayload
  ): Observable<ApiResponse<AdminEvent>> {
    return this.http.post<ApiResponse<AdminEvent>>(
      `${this.apiUrl}/events`,
      data,
      {
        headers: this.authHeaders()
      }
    );
  }

  updateEvent(
    eventId: number,
    data: Partial<EventPayload>
  ): Observable<ApiResponse<AdminEvent>> {
    return this.http.put<ApiResponse<AdminEvent>>(
      `${this.apiUrl}/events/${eventId}`,
      data,
      {
        headers: this.authHeaders()
      }
    );
  }

  deleteEvent(
    eventId: number
  ): Observable<DeleteResponse> {
    return this.http.delete<DeleteResponse>(
      `${this.apiUrl}/events/${eventId}`,
      {
        headers: this.authHeaders()
      }
    );
  }

  // Admin tarafından etkinliği iptal etme
  cancelEvent(
    eventId: number
  ): Observable<CancelEventResponse> {
    return this.http.patch<CancelEventResponse>(
      `${this.apiUrl}/events/${eventId}/cancel`,
      {},
      {
        headers: this.authHeaders()
      }
    );
  }

  // KATEGORİ YÖNETİMİ

  categories(): Observable<ApiResponse<AdminCategory[]>> {
    return this.http.get<ApiResponse<AdminCategory[]>>(
      `${this.apiUrl}/categories`
    );
  }

  createCategory(
    name: string
  ): Observable<ApiResponse<AdminCategory>> {
    return this.http.post<ApiResponse<AdminCategory>>(
      `${this.apiUrl}/categories`,
      { name },
      {
        headers: this.authHeaders()
      }
    );
  }

  // MEKÂN YÖNETİMİ

  locations(): Observable<ApiResponse<AdminLocation[]>> {
    return this.http.get<ApiResponse<AdminLocation[]>>(
      `${this.apiUrl}/locations`
    );
  }

  createLocation(
    data: LocationPayload
  ): Observable<ApiResponse<AdminLocation>> {
    return this.http.post<ApiResponse<AdminLocation>>(
      `${this.apiUrl}/locations`,
      data,
      {
        headers: this.authHeaders()
      }
    );
  }

updateLocation(
  locationId: number,
  data: LocationPayload
): Observable<ApiResponse<AdminLocation>> {
  return this.http.patch<ApiResponse<AdminLocation>>(
    `${this.apiUrl}/locations/${locationId}`,
    data,
    {
      headers: this.authHeaders()
    }
  );
}

  // BİLET YÖNETİMİ

  createTicket(
    eventId: number,
    data: TicketPayload
  ): Observable<ApiResponse<AdminTicket>> {
    return this.http.post<ApiResponse<AdminTicket>>(
      `${this.apiUrl}/events/${eventId}/tickets`,
      data,
      {
        headers: this.authHeaders()
      }
    );
  }

  updateTicket(
    eventId: number,
    ticketId: number,
    data: TicketUpdatePayload
  ): Observable<ApiResponse<AdminTicket>> {
    return this.http.patch<ApiResponse<AdminTicket>>(
      `${this.apiUrl}/events/${eventId}/tickets/${ticketId}`,
      data,
      {
        headers: this.authHeaders()
      }
    );
  }

  deleteTicket(
    eventId: number,
    ticketId: number
  ): Observable<DeleteResponse> {
    return this.http.delete<DeleteResponse>(
      `${this.apiUrl}/events/${eventId}/tickets/${ticketId}`,
      {
        headers: this.authHeaders()
      }
    );
  }
}
