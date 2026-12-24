
import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpHeaders, HttpClient } from '@angular/common/http';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';

// Etkinliklerde gösterilen bilet bilgileri
export interface TicketOption {
  ticket_id: number;
  type: string;
  price: number;
  remaining: number;
}

// Frontend'de kullanılan etkinlik modeli
export interface EventCard {
  event_id: number;
  title: string;
  description: string;
  date: string;
  city: string;
  location: string;
  category: string;
  price: number;
  image: string;
  tickets: TicketOption[];
  start_time: string | null;
  end_time: string | null;
  status: string;
}

// Backend'den gelen etkinlik verilerinin yapısı
interface BackendEvent {
  event_id: number;
  title: string;
  description: string;
  event_date: string;
  start_time?: string | null;
  end_time?: string | null;
  status?: string;
  date?: string;
  city?: string;
  location?: string;
  category?: string;
  price?: number | string;
  image?: string;
  tickets?: {
    ticket_id: number;
    type: string;
    price: number | string;
    remaining: number;
  }[];
}

interface EventsResponse {
  success: boolean;
  data: BackendEvent[];
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class EventDataService {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly apiUrl = 'http://localhost:3000/events';

  // Etkinlikler signal içerisinde tutulur.
  private readonly eventsSignal = signal<EventCard[]>([]);

  readonly loading = signal(false);
  readonly error = signal('');

  constructor() {
    this.loadEvents();

    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(event => {
        const url = event.urlAfterRedirects.split('?')[0];

        if (
          url === '/events' ||
          url.startsWith('/event-detail/')
        ) {
          this.loadEvents();
        }
      });
  }

  // Etkinlikleri backend API'sinden getirir.
  loadEvents(): void {
    this.loading.set(true);
    this.error.set('');

    this.http.get<EventsResponse>(this.apiUrl).subscribe({
      next: response => {
        if (!response.success || !Array.isArray(response.data)) {
          this.error.set('Etkinlik verileri alınamadı.');
          this.loading.set(false);
          return;
        }

        const events = response.data.map(
          event => this.mapEvent(event)
        );

        this.eventsSignal.set(events);
        this.loading.set(false);
      },

      error: error => {
        console.error('Etkinlikler yüklenemedi:', error);

        this.error.set(
          'Etkinlikler yüklenirken bir hata oluştu.'
        );

        this.loading.set(false);
      }
    });
  }

  // Etkinlik kategorisine uygun görseli seçer.
  private getCategoryImage(category: string): string {
    const name = category
      .toLocaleLowerCase('tr-TR')
      .trim();

if (name.includes('sergi')) {
  return '/images/events/exhibition.jpg';
}

    if (
      name.includes('teknoloji') ||
      name.includes('yazılım')
    ) {
      return '/images/events/technology.jpg';
    }

    if (name.includes('tiyatro')) {
      return '/images/events/theater.jpg';
    }

    if (
      name.includes('atölye') ||
      name.includes('workshop')
    ) {
      return '/images/events/workshop.jpg';
    }

if (
  name.includes('sağlık') ||
  name.includes('yaşam') ||
  name.includes('wellness')
) {
  return '/images/events/wellness.jpg';
}


    if (
      name.includes('sanat') ||
      name.includes('kültür')
    ) {
      return '/images/events/art.jpg';
    }

    if (
      name.includes('konser') ||
      name.includes('müzik')
    ) {
      return '/images/events/concert.jpg';
    }

    // Tanımlanmamış kategoriler için varsayılan görsel
    return '/images/events/concert.jpg';
  }

  // Backend verisini frontend modeline dönüştürür.
  private mapEvent(event: BackendEvent): EventCard {
    return {
      event_id: event.event_id,
      title: event.title,
      description: event.description ?? '',
      date: event.date || event.event_date,
      start_time: event.start_time ?? null,
      end_time: event.end_time ?? null,
      status: event.status ?? 'ACTIVE',
      city: event.city || '',
      location: event.location || '',
      category: event.category || '',
      price: Number(event.price ?? 0),

      // Özel görsel varsa onu kullan, yoksa kategori görselini seç.
      image: event.image || this.getCategoryImage(event.category || ''),

      tickets: (event.tickets || []).map(ticket => ({
        ticket_id: ticket.ticket_id,
        type: ticket.type,
        price: Number(ticket.price),
        remaining: ticket.remaining
      }))
    };
  }

  // Tüm etkinlikleri döndürür.
  getAll(): EventCard[] {
    return this.eventsSignal();
  }

  // ID'ye göre etkinliği bulur.
  getById(id: number): EventCard | undefined {
    return this.eventsSignal().find(
      event => event.event_id === id
    );
  }

  // Kullanıcının ilgi alanlarına göre etkinlik önerileri
  getRecommendations() {
    let token = '';

    if (isPlatformBrowser(this.platformId)) {
      token = sessionStorage.getItem('etkinlix_token') ?? '';
    }

    return this.http.get<EventsResponse>(
      `${this.apiUrl}/recommendations`,
      {
        headers: new HttpHeaders({
          Authorization: `Bearer ${token}`
        })
      }
    );
  }

  // Önerilen etkinlikleri frontend modeline dönüştürür.
  mapRecommendations(events: BackendEvent[]): EventCard[] {
    return events.map(event => this.mapEvent(event));
  }
}
