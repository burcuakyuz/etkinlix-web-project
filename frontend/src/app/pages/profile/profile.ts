
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';

type ProfileSection = 'general' | 'events' | 'reviews';
type EventFilter = 'all' | 'upcoming' | 'completed';
type ReviewFilter = 'all' | 'five' | 'other';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.css'
})
export class Profile {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  readonly user = this.auth.currentUser;
  readonly activeSection = signal<ProfileSection>('general');
readonly eventFilter = signal<EventFilter>('all');
readonly reviewFilter = signal<ReviewFilter>('all');

selectReviewFilter(filter: ReviewFilter): void {
  this.reviewFilter.set(filter);
}

selectEventFilter(filter: EventFilter): void {
  this.eventFilter.set(filter);
}

  // Sol menü başlangıçta açık
  readonly sidebarCollapsed = signal(false);

  readonly fullName = computed(() => {
    const user = this.user();
    return user ? `${user.name} ${user.surname}` : '';
  });

  readonly initials = computed(() => {
    const user = this.user();

    if (!user) return '?';

    return (
      user.name.charAt(0) +
      user.surname.charAt(0)
    ).toLocaleUpperCase('tr-TR');
  });

  readonly roleLabel = computed(() =>
    this.user()?.role === 'ADMIN'
      ? 'Yönetici'
      : 'Katılımcı'
  );

  toggleSidebar(): void {
    this.sidebarCollapsed.update(value => !value);
  }

  selectSection(section: ProfileSection): void {
    this.activeSection.set(section);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}