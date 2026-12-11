
import {
  Component,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  CommonModule,
  registerLocaleData
} from '@angular/common';

import localeTr from '@angular/common/locales/tr';

import {
  ActivatedRoute,
  RouterLink
} from '@angular/router';

import { toSignal } from '@angular/core/rxjs-interop';

import { EventDataService } from '../../services/event-data';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { RegistrationService } from '../../services/registration';
import { Auth } from '../../services/auth';

registerLocaleData(localeTr);

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.css'
})
export class EventDetail {
private readonly registrationService = inject(RegistrationService);
private readonly auth = inject(Auth);
private readonly router = inject(Router);

readonly joining = signal(false);
readonly joinMessage = signal('');
readonly joinError = signal(false);

joinEvent(): void {
  if (this.joining()) return;

  const event = this.event();
  const ticket = this.selectedTicket();

  this.joinMessage.set('');
  this.joinError.set(false);

  if (!event || !ticket) {
    this.joinError.set(true);
    this.joinMessage.set('Lütfen bir bilet türü seçin.');
    return;
  }

  if (!this.auth.currentUser()) {
    this.router.navigate(['/login']);
    return;
  }

  if (ticket.remaining <= 0) {
    this.joinError.set(true);
    this.joinMessage.set('Bu bilet türünün kontenjanı dolmuş.');
    return;
  }

  this.joining.set(true);

  this.registrationService.register(
    event.event_id,
    ticket.ticket_id
  ).subscribe({
    next: (response) => {
      this.joining.set(false);

      if (response.success) {
        this.joinMessage.set(
          'Katılım kaydın oluşturuldu. Ödeme ve onay durumunu Etkinliklerim bölümünden takip edebilirsin.'
        );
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
  private readonly route = inject(ActivatedRoute);
  private readonly eventService = inject(EventDataService);

  private readonly routeParams = toSignal(
    this.route.paramMap,
    {
      initialValue: this.route.snapshot.paramMap
    }
  );

  readonly event = computed(() => {
    const id = Number(this.routeParams().get('id'));
    return this.eventService.getById(id);
  });

  readonly selectedTicketId = signal<number | null>(null);

  readonly selectedTicket = computed(() => {
    const currentEvent = this.event();

    return currentEvent?.tickets.find(
      ticket => ticket.ticket_id === this.selectedTicketId()
    );
  });

  selectTicket(ticketId: number): void {
    this.selectedTicketId.set(ticketId);
  }

  // Hava durumu bölümünün örnek verileri
  // Backend API bağlantısı daha sonra yapılacak.

  readonly weather = {
    status: 'demo',
    temperature: 12,
    condition: 'Parçalı bulutlu',
    city: 'Ankara',
    warning: 'Etkinlik günü için hava koşullarını kontrol edin.'
  };

  getWeatherWarning(): string {
    return this.weather.warning;
  }

  // Değerlendirme arayüzü için geçici durum
  readonly selectedRating = signal(0);
  readonly reviewText = signal('');

  readonly ratingOptions = [1, 2, 3, 4, 5];

  readonly reviewExamples = [
    {
      name: 'Örnek Katılımcı',
      rating: 5,
      comment: 'Etkinlik organizasyonu oldukça başarılıydı.',
      date: 'Örnek değerlendirme'
    }
  ];

  selectRating(rating: number): void {
    this.selectedRating.set(rating);
  }

  updateReview(text: string): void {
    this.reviewText.set(text);
  }


}
