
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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { EventDataService } from '../../services/event-data';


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

  private readonly eventService = inject(EventDataService);

  readonly events = this.eventService.getAll();

  searchTerm = signal('');
  selectedCity = signal('');
  selectedCategory = signal('');
  startDate = signal('');
  endDate = signal('');

  readonly cities = [
    ...new Set(this.events.map(event => event.city))
  ];

  readonly categories = [
    ...new Set(this.events.map(event => event.category))
  ];

  readonly filteredEvents = computed(() => {
    const search = this.searchTerm()
      .trim()
      .toLocaleLowerCase('tr-TR');

    return this.events.filter(event => {

      const matchesSearch =
        event.title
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
    });
  });

  clearFilters(): void {
    this.searchTerm.set('');
    this.selectedCity.set('');
    this.selectedCategory.set('');
    this.startDate.set('');
    this.endDate.set('');
  }
}
