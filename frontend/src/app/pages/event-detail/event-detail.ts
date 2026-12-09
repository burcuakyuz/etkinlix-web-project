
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

registerLocaleData(localeTr);

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.css'
})
export class EventDetail {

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
