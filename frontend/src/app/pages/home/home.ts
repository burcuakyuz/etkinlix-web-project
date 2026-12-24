
import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EventDataService } from '../../services/event-data';
import { RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';
import { signal } from '@angular/core';
import { AdminService, AdminCategory } from '../../services/admin';

@Component({
  selector: 'app-home',
 imports: [RouterLink, DatePipe],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home {
  auth = inject(Auth);

  private readonly eventService = inject(EventDataService);

  // Backend'den gelen yaklaşan etkinlikler
  readonly upcomingEvents = computed(() => {
    const today = new Date().toLocaleDateString('en-CA', {
      timeZone: 'Europe/Istanbul'
    });

    return this.eventService.getAll()
      .filter(event =>
        event.status === 'ACTIVE' &&
        event.date >= today
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  });

  cities = [
    'Sivas',
    'Ankara',
    'İstanbul',
    'İzmir',
    'Konya'
  ];

  
private readonly adminService = inject(AdminService);

readonly categories = signal<AdminCategory[]>([]);

readonly categoryIcons: Record<string, string> = {
  'Konser': '🎵',
  'Teknoloji': '💻',
  'Tiyatro': '🎭',
  'Eğitim': '🎓',
  'Spor': '⚽',
  'Festival': '🎉',
  'Atölye': '🎨',
  'Sanat': '🎨',
  'Kültür ve Sanat': '🎨',
'Sağlık ve Yaşam': '💚',
'Sosyal Etkinlikler': '🎉',
};

getCategoryIcon(name: string): string {
  return this.categoryIcons[name] ?? '✨';
}

constructor() {
  this.adminService.categories().subscribe({
    next: response => {
      this.categories.set(response.data ?? []);
    },
    error: err => {
      console.error('Kategoriler yüklenemedi:', err);
    }
  });
}
}
