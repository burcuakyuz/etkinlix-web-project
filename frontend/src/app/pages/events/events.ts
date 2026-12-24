
import {
  Component,
  computed,
  inject,
  signal,
  afterNextRender
} from '@angular/core';

import {
  CommonModule,
  registerLocaleData
} from '@angular/common';

import localeTr from '@angular/common/locales/tr';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';

import {
  EventDataService,
  EventCard
} from '../../services/event-data';

import { forkJoin } from 'rxjs';
import { AdminService } from '../../services/admin';
import { UserInterestsService } from '../../services/user-interests';



registerLocaleData(localeTr);

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './events.html',
  styleUrl: './events.css'
})
export class Events {

private readonly adminService = inject(AdminService);
private readonly interestsService = inject(UserInterestsService);

readonly interestCategoryNames = signal<string[]>([]);

  private readonly eventService = inject(EventDataService);

private readonly route = inject(ActivatedRoute);

  // Kullanıcıya özel önerilen etkinlikler
  readonly recommendedEvents = signal<EventCard[]>([]);

  readonly recommendationsLoading = signal(false);
  readonly recommendationsError = signal('');

 
constructor() {
  // Ana sayfadan gelen şehir ve kategori filtrelerini uygula.
  this.route.queryParamMap.subscribe(params => {
    this.selectedCity.set(params.get('city') ?? '');
    this.selectedCategory.set(params.get('category') ?? '');
  });

  
afterNextRender(() => {
  this.loadRecommendations();
  this.loadInterestCategories();
});

}

loadInterestCategories(): void {
  const token = sessionStorage.getItem('etkinlix_token');

  if (!token) {
    this.interestCategoryNames.set([]);
    return;
  }

  forkJoin({
    categories: this.adminService.categories(),
    interests: this.interestsService.getMyInterests()
  }).subscribe({
    next: ({ categories, interests }) => {
      const selectedIds = interests.data?.category_ids ?? [];

      const names = (categories.data ?? [])
        .filter(category =>
          selectedIds.includes(category.category_id)
        )
        .map(category => category.name);

      this.interestCategoryNames.set(names);
    },
    error: error => {
      console.error('İlgi alanları yüklenemedi:', error);
      this.interestCategoryNames.set([]);
    }
  });
}

  loadRecommendations(): void {
    const token = sessionStorage.getItem('etkinlix_token');

    // Giriş yapılmamışsa öneri isteği gönderme
    if (!token) {
      this.recommendedEvents.set([]);
      return;
    }

    this.recommendationsLoading.set(true);
    this.recommendationsError.set('');

    this.eventService.getRecommendations().subscribe({
      next: response => {
        this.recommendedEvents.set(
          this.eventService.mapRecommendations(response.data ?? [])
        );

        this.recommendationsLoading.set(false);
      },
      error: err => {
        console.error('Öneriler yüklenemedi:', err);

        this.recommendationsError.set(
          err.error?.message ?? 'Öneriler yüklenemedi.'
        );

        this.recommendationsLoading.set(false);
      }
    });
  }


  // Etkinlikler backend'den geldikçe otomatik güncellenir.
  readonly events = computed(() => this.eventService.getAll());

readonly displayRecommendations = computed(() => {
  const interests = this.interestCategoryNames();

  if (interests.length === 0) {
    return [];
  }

  const today = new Date().toLocaleDateString('en-CA', {
    timeZone: 'Europe/Istanbul'
  });

  const availableEvents = this.events().filter(event =>
    event.status === 'ACTIVE' &&
    event.date >= today &&
    event.tickets.some(ticket => ticket.remaining > 0)
  );

  // Backend'in önerdiği etkinliklere öncelik ver.
  const recommended = this.recommendedEvents().filter(event =>
    availableEvents.some(item => item.event_id === event.event_id)
  );

  // 1. Kullanıcının ilgi alanından bir etkinlik.
  const interestEvent =
    recommended.find(event =>
      interests.includes(event.category)
    ) ??
    availableEvents.find(event =>
      interests.includes(event.category)
    );

  // 2. Farklı bir kategoriden bir etkinlik.
  const discoveryEvent = availableEvents.find(event =>
    !interests.includes(event.category) &&
    event.event_id !== interestEvent?.event_id
  );

  return [interestEvent, discoveryEvent]
    .filter((event): event is EventCard => event !== undefined);
});
  readonly loading = this.eventService.loading;
  readonly error = this.eventService.error;

  readonly searchTerm = signal('');
  readonly selectedCity = signal('');
  readonly selectedCategory = signal('');
  readonly startDate = signal('');
  readonly endDate = signal('');

  // Şehir ve kategori seçenekleri gerçek etkinliklerden oluşturulur.
  get cities(): string[] {
    return [...new Set(
      this.events()
        .map(event => event.city)
        .filter(Boolean)
    )];
  }

  get categories(): string[] {
    return [...new Set(
      this.events()
        .map(event => event.category)
        .filter(Boolean)
    )];
  }

  // Kullanıcının seçtiği filtrelere uygun etkinlikleri listeler.
  readonly filteredEvents = computed(() => {

    const search = this.searchTerm()
      .trim()
      .toLocaleLowerCase('tr-TR');

    return this.events().filter(event => {

      const matchesSearch = event.title
        .toLocaleLowerCase('tr-TR')
        .includes(search);

      const matchesCity =
        !this.selectedCity() ||
        event.city === this.selectedCity();

      const matchesCategory =
        !this.selectedCategory() ||
        event.category === this.selectedCategory();

      const matchesStartDate =
        !this.startDate() ||
        event.date >= this.startDate();

      const matchesEndDate =
        !this.endDate() ||
        event.date <= this.endDate();

      return (
        matchesSearch &&
        matchesCity &&
        matchesCategory &&
        matchesStartDate &&
        matchesEndDate
      );

    }).sort((a, b) => {
      const aFinished = this.isFinished(a);
      const bFinished = this.isFinished(b);

      if (aFinished !== bFinished) {
        return Number(aFinished) - Number(bFinished);
      }

      return a.date.localeCompare(b.date);
    });
  });

// Etkinliğin bitiş zamanını Türkiye saatine göre hesaplar.
private eventEndDate(event: EventCard): Date {
  const time = event.end_time || '23:59:59';

  return new Date(`${event.date}T${time}+03:00`);
}

// Etkinliğin sona erip ermediğini belirler.
isFinished(event: EventCard): boolean {
  if (event.status === 'COMPLETED') {
    return true;
  }

  if (event.status === 'CANCELLED') {
    return false;
  }

  const endDate = this.eventEndDate(event);

  return !Number.isNaN(endDate.getTime()) &&
    Date.now() >= endDate.getTime();
}
  clearFilters(): void {
    this.searchTerm.set('');
    this.selectedCity.set('');
    this.selectedCategory.set('');
    this.startDate.set('');
    this.endDate.set('');
  }

  // Etkinlikler API'den tekrar alınmak istendiğinde kullanılır.
  refreshEvents(): void {
    this.eventService.loadEvents();
  }
}
