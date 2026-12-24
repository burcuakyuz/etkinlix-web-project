
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  PLATFORM_ID
} from '@angular/core';

import {
  CommonModule,
  isPlatformBrowser,
  registerLocaleData
} from '@angular/common';

import localeTr from '@angular/common/locales/tr';

import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  EventDataService,
  EventCard
} from '../../services/event-data';
import { RegistrationService } from '../../services/registration';
import { Auth } from '../../services/auth';


import {
  EventReview,
  ReviewService
} from '../../services/review';

import { HttpClient } from '@angular/common/http';

registerLocaleData(localeTr);

interface MyEventRegistration {
  registration_id: number;
  event_id: number;
  status: string;
}

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.css'
})
export class EventDetail {

  // SERVİSLER

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(Auth);
  private readonly eventService = inject(EventDataService);
  private readonly registrationService = inject(RegistrationService);
  private readonly reviewService = inject(ReviewService);

readonly myReviewedEventIds = signal<number[]>([]);
readonly myReviewsLoading = signal(true);

  private readonly platformId = inject(PLATFORM_ID);

  // ETKİNLİK BİLGİLERİ

  private readonly routeParams = toSignal(
    this.route.paramMap,
    {
      initialValue: this.route.snapshot.paramMap
    }
  );

  readonly eventId = computed(() =>
    Number(this.routeParams().get('id'))
  );

  readonly event = computed(() => {
    const id = this.eventId();

    if (!Number.isInteger(id) || id <= 0) {
      return undefined;
    }

    return this.eventService.getById(id);
  });

isFinished(event: EventCard): boolean {
  if (event.status === 'COMPLETED') {
    return true;
  }

  if (event.status === 'CANCELLED') {
    return false;
  }

  if (!event.date || !event.end_time) {
    return false;
  }

  const endDate = new Date(
    `${event.date}T${event.end_time}+03:00`
  );

  return !Number.isNaN(endDate.getTime()) &&
    Date.now() >= endDate.getTime();
}

  // BİLET SEÇİMİ

  readonly selectedTicketId = signal<number | null>(null);

readonly ticketQuantity = signal(1);

readonly totalTicketPrice = computed(() => {
  const ticket = this.selectedTicket();

  if (!ticket) return 0;

  return Number(ticket.price) * this.ticketQuantity();
});

decreaseTicketQuantity(): void {
  this.ticketQuantity.update(quantity =>
    Math.max(1, quantity - 1)
  );
}

increaseTicketQuantity(): void {
  const ticket = this.selectedTicket();

  if (!ticket) return;

  this.ticketQuantity.update(quantity =>
    Math.min(ticket.remaining, 10, quantity + 1)
  );
}
  readonly selectedTicket = computed(() => {
    const currentEvent = this.event();

    return currentEvent?.tickets.find(
      ticket => ticket.ticket_id === this.selectedTicketId()
    );
  });

  
selectTicket(ticketId: number): void {
  this.selectedTicketId.set(ticketId);
  this.ticketQuantity.set(1);
}
  // KULLANICININ KATILIM DURUMU

  readonly myRegistration = signal<MyEventRegistration | null>(null);
  readonly registrationLoading = signal(false);
  readonly registrationError = signal(false);

  loadMyRegistration(eventId: number): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.registrationLoading.set(true);
    this.registrationError.set(false);
    this.myRegistration.set(null);

    this.registrationService.getMyRegistrations().subscribe({
      next: response => {
        if (this.eventId() !== eventId) {
          return;
        }

        const data: unknown = response.data;

        const records: MyEventRegistration[] = Array.isArray(data)
          ? data
          : (
              data &&
              typeof data === 'object' &&
              'registrations' in data &&
              Array.isArray(data.registrations)
            )
              ? data.registrations
              : [];

        const matchingRecords = records.filter(
          item =>
            Number(item.event_id) === eventId &&
            (
              item.status === 'CONFIRMED' ||
              item.status === 'PENDING'
            )
        );

        const confirmed = matchingRecords.find(
          item => item.status === 'CONFIRMED'
        );

        const pending = matchingRecords.find(
          item => item.status === 'PENDING'
        );

        this.myRegistration.set(confirmed ?? pending ?? null);
        this.registrationLoading.set(false);
      },

      error: error => {
        if (this.eventId() !== eventId) {
          return;
        }

        console.error('Katılım bilgileri alınamadı:', error);

        this.registrationLoading.set(false);
        this.registrationError.set(true);
      }
    });
  }

  // KATILIM KAYDI OLUŞTURMA

  readonly joining = signal(false);
  readonly joinMessage = signal('');
  readonly joinError = signal(false);

  joinEvent(): void {
    if (this.joining() || this.registrationLoading()) {
      return;
    }

    const currentEvent = this.event();
    const ticket = this.selectedTicket();

    this.joinMessage.set('');
    this.joinError.set(false);

    if (!currentEvent || !ticket) {
      this.joinError.set(true);
      this.joinMessage.set('Lütfen bir bilet türü seçin.');
      return;
    }

    if (!this.auth.currentUser()) {
      this.router.navigate(['/login']);
      return;
    }

    if (this.registrationError()) {
      this.joinError.set(true);
      this.joinMessage.set(
        'Katılım durumun doğrulanamadı. Lütfen tekrar dene.'
      );
      return;
    }

    const existingRegistration = this.myRegistration();

    if (existingRegistration?.status === 'CONFIRMED') {
      this.joinError.set(true);
      this.joinMessage.set(
        'Bu etkinliğe katılımın zaten onaylanmış.'
      );
      return;
    }

    if (existingRegistration?.status === 'PENDING') {
      this.router.navigate([
        '/payment',
        currentEvent.event_id,
        existingRegistration.registration_id
      ]);
      return;
    }

    
if (ticket.remaining < this.ticketQuantity()) {
  this.joinError.set(true);
  this.joinMessage.set(
    'Seçtiğin adet için yeterli bilet bulunmuyor.'
  );
  return;
}
    this.joining.set(true);

   
this.registrationService.register(
  currentEvent.event_id,
  ticket.ticket_id,
  this.ticketQuantity()
)
.subscribe({
      next: response => {
        this.joining.set(false);

        if (response.success && response.data?.registration_id) {
          this.router.navigate([
            '/payment',
            currentEvent.event_id,
            response.data.registration_id
          ]);
        } else {
          this.joinError.set(true);
          this.joinMessage.set(
            response.message || 'Katılım kaydı oluşturulamadı.'
          );
        }
      },

      error: (error: HttpErrorResponse) => {
        this.joining.set(false);
        this.joinError.set(true);

        if (error.status === 401) {
          this.joinMessage.set(
            'Oturumun geçersiz veya süresi dolmuş. Lütfen yeniden giriş yap.'
          );
        } else {
          this.joinMessage.set(
            error.error?.message ||
            'Katılım işlemi sırasında bir hata oluştu.'
          );
        }
      }
    });
  }

  // HAVA DURUMU (ŞİMDİLİK DEMO)
readonly weather = signal<{
  status: string;
  temperature_max_c?: number;
  temperature_min_c?: number;
  precipitation_probability?: number;
  wind_gust_kmh?: number;
  weather_code?: number;
  warnings?: string[];
} | null>(null);

readonly weatherLoading = signal(false);

private readonly weatherHttp = inject(HttpClient);

private loadWeather(eventId: number): void {
  this.weatherLoading.set(true);
  this.weather.set(null);

  this.weatherHttp.get<{
    success: boolean;
    data: {
      status: string;
      temperature_max_c?: number;
      temperature_min_c?: number;
      precipitation_probability?: number;
      wind_gust_kmh?: number;
      weather_code?: number;
      warnings?: string[];
    };
  }>(`http://localhost:3000/events/${eventId}/weather`)
    .subscribe({
      next: (response) => {
        this.weather.set(response.data);
        this.weatherLoading.set(false);
      },
      error: () => {
        this.weather.set({ status: 'error' });
        this.weatherLoading.set(false);
      }
    });
}

  // YORUM VE PUANLAMA

  readonly selectedRating = signal(0);
  readonly reviewText = signal('');

  readonly ratingOptions = [1, 2, 3, 4, 5];

  readonly reviewSubmitting = signal(false);
  readonly reviewMessage = signal('');
  readonly reviewError = signal(false);

  selectRating(rating: number): void {
    if (
      Number.isInteger(rating) &&
      rating >= 1 &&
      rating <= 5
    ) {
      this.selectedRating.set(rating);
    }
  }

  updateReview(text: string): void {
    this.reviewText.set(text);
  }

  // GERÇEK ETKİNLİK DEĞERLENDİRMELERİ

  readonly eventReviews = signal<EventReview[]>([]);
  readonly reviewCount = signal(0);
  readonly averageEventRating = signal<number | null>(null);

  readonly eventReviewsLoading = signal(false);
  readonly eventReviewsError = signal('');

loadMyReviews(): void {
  if (!isPlatformBrowser(this.platformId)) {
    return;
  }

  const token = sessionStorage.getItem('etkinlix_token');

  if (!token) {
    this.myReviewsLoading.set(false);
    this.myReviewedEventIds.set([]);
    return;
  }

  this.myReviewsLoading.set(true);

  this.reviewService.getMyReviews().subscribe({
    next: response => {
      this.myReviewedEventIds.set(
        (response.data ?? []).map(review => review.event_id)
      );
      this.myReviewsLoading.set(false);
    },
    error: err => {
      console.error('Kullanıcı değerlendirmeleri alınamadı:', err);
      this.myReviewsLoading.set(false);
    }
  });
}

hasReviewed(eventId: number): boolean {
  return this.myReviewedEventIds().includes(eventId);
}

  loadEventReviews(eventId: number): void {
    this.eventReviewsLoading.set(true);
    this.eventReviewsError.set('');

    this.eventReviews.set([]);
    this.reviewCount.set(0);
    this.averageEventRating.set(null);

    this.reviewService.getEventReviews(eventId).subscribe({
      next: response => {
        if (this.eventId() !== eventId) {
          return;
        }

        this.eventReviews.set(response.data.reviews ?? []);
        this.reviewCount.set(response.data.count ?? 0);

        this.averageEventRating.set(
          response.data.average_rating ?? null
        );

        this.eventReviewsLoading.set(false);
      },

      error: error => {
        if (this.eventId() !== eventId) {
          return;
        }

        console.error(
          'Etkinlik değerlendirmeleri alınamadı:',
          error
        );

        this.eventReviewsError.set(
          'Etkinlik değerlendirmeleri yüklenemedi.'
        );

        this.eventReviewsLoading.set(false);
      }
    });
  }

  // DEĞERLENDİRME GÖNDERME

  submitReview(): void {
    if (this.reviewSubmitting()) {
      return;
    }

    const currentEvent = this.event();
    const rating = this.selectedRating();
    const comment = this.reviewText().trim();

    this.reviewMessage.set('');
    this.reviewError.set(false);

    if (!currentEvent) {
      this.reviewError.set(true);
      this.reviewMessage.set('Etkinlik bulunamadı.');
      return;
    }

    if (!this.auth.currentUser()) {
      this.router.navigate(['/login']);
      return;
    }

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      this.reviewError.set(true);
      this.reviewMessage.set(
        'Lütfen 1 ile 5 arasında yıldız seç.'
      );
      return;
    }

    if ([...comment].length > 1000) {
      this.reviewError.set(true);
      this.reviewMessage.set(
        'Yorum en fazla 1000 karakter olabilir.'
      );
      return;
    }

    this.reviewSubmitting.set(true);

    this.reviewService.createReview(
      currentEvent.event_id,
      rating,
      comment
    ).subscribe({
      next: response => {
        this.reviewSubmitting.set(false);

        if (response.success) {
          this.selectedRating.set(0);
          this.reviewText.set('');

          this.reviewMessage.set(
            'Değerlendirmen başarıyla kaydedildi!'
          );

          this.reviewError.set(false);

this.myReviewedEventIds.update(ids =>
  ids.includes(currentEvent.event_id)
    ? ids
    : [...ids, currentEvent.event_id]
);
          this.loadEventReviews(currentEvent.event_id);
        } else {
          this.reviewError.set(true);
          this.reviewMessage.set(
            response.message ||
            'Değerlendirme kaydedilemedi.'
          );
        }
      },

      error: (error: HttpErrorResponse) => {
        this.reviewSubmitting.set(false);
        this.reviewError.set(true);

        if (error.status === 401) {
          this.reviewMessage.set(
            'Oturumun geçersiz veya süresi dolmuş. Lütfen yeniden giriş yap.'
          );
        } else {
          this.reviewMessage.set(
            error.error?.message ||
            'Değerlendirme gönderilirken bir hata oluştu.'
          );
        }
      }
    });
  }

  // SAYFA AÇILDIĞINDA VERİLERİ YÜKLEME

  constructor() {
    effect(() => {
      const id = this.eventId();

      if (Number.isInteger(id) && id > 0) {
        this.loadEventReviews(id);
      }
    });

    effect(() => {
      const user = this.auth.currentUser();
      const id = this.eventId();

      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

if (user && Number.isInteger(id) && id > 0) {
  this.loadMyRegistration(id);
  this.loadMyReviews();
} else {
  this.registrationLoading.set(false);
  this.registrationError.set(false);

  this.myReviewedEventIds.set([]);
  this.myReviewsLoading.set(false);
}

    });

effect(() => {
  const id = this.eventId();

  if (!isPlatformBrowser(this.platformId)) {
    return;
  }

  if (Number.isInteger(id) && id > 0) {
    this.loadWeather(id);
  }
});

  }
}
