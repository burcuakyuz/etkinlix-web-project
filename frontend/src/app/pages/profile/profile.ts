

import {
  Component,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { Review, ReviewService } from '../../services/review';
import { Auth } from '../../services/auth';
import {
  Registration,
  RegistrationService
} from '../../services/registration';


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

showLogoutConfirm = false;

openLogoutConfirm(): void {
  this.showLogoutConfirm = true;
}

closeLogoutConfirm(): void {
  this.showLogoutConfirm = false;
}

confirmLogout(): void {
  this.showLogoutConfirm = false;
  this.logout();
}
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly registrationService = inject(RegistrationService);
// Değerlendirme verilerini backend'den almak için kullandığımız servis
private readonly reviewService = inject(ReviewService);
  readonly user = this.auth.currentUser;

  readonly activeSection = signal<ProfileSection>('general');
  readonly eventFilter = signal<EventFilter>('all');
  readonly reviewFilter = signal<ReviewFilter>('all');

  // Kullanıcının backend'den gelen değerlendirmeleri
  readonly reviews = signal<Review[]>([]);

  // Değerlendirmeler yüklenirken gösterilecek durum
  readonly reviewsLoading = signal(false);

  // API isteği başarısız olursa hata mesajını tutar
  readonly reviewsError = signal('');

  // Kullanıcının yaptığı toplam değerlendirme sayısı
  readonly totalReviews = computed(() => this.reviews().length);

  // Kullanıcının verdiği puanların ortalaması
  readonly averageRating = computed(() => {
    const reviews = this.reviews();

    if (reviews.length === 0) {
      return 0;
    }

    const totalRating = reviews.reduce(
      (total, review) => total + review.rating,
      0
    );

    return totalRating / reviews.length;
  });

  // Seçilen yıldız filtresine göre değerlendirmeleri listeler
  readonly filteredReviews = computed(() => {
    const reviews = this.reviews();
    const filter = this.reviewFilter();

    if (filter === 'five') {
      return reviews.filter(review => review.rating === 5);
    }

    if (filter === 'other') {
      return reviews.filter(review => review.rating <= 4);
    }

    return reviews;
  });

  readonly sidebarCollapsed = signal(false);

  // Backend'den gelen gerçek katılım kayıtları
  readonly registrations = signal<Registration[]>([]);
  readonly registrationsLoading = signal(false);
  readonly registrationsError = signal('');
readonly cancellingRegistrationId = signal<number | null>(null);
readonly cancellationError = signal('');
readonly registrationToCancel = signal<Registration | null>(null);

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

  // Tarihi geçmiş etkinlikleri ayırmak için
  private isCompleted(registration: Registration): boolean {
    if (registration.status === 'CANCELLED') {
      return false;
    }

    const eventDate = registration.event?.event_date;

    if (!eventDate) return false;

    const today = new Date();
    const localToday = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0')
    ].join('-');

    return eventDate < localToday;
  }

  readonly filteredRegistrations = computed(() => {
    const registrations = this.registrations();
    const filter = this.eventFilter();

    if (filter === 'upcoming') {
      return registrations.filter(
        registration =>
          registration.status !== 'CANCELLED' &&
          !this.isCompleted(registration)
      );
    }

    if (filter === 'completed') {
      return registrations.filter(
        registration => this.isCompleted(registration)
      );
    }

    return registrations;
  });

  readonly totalRegistrations = computed(
    () => this.registrations().length
  );

  readonly upcomingRegistrations = computed(
    () => this.registrations().filter(
      registration =>
        registration.status !== 'CANCELLED' &&
        !this.isCompleted(registration)
    ).length
  );

  readonly completedRegistrations = computed(
    () => this.registrations().filter(
      registration => this.isCompleted(registration)
    ).length
  );


// Kullanıcıya özel verileri yalnızca tarayıcı açıldıktan sonra yükler.
constructor() {
  afterNextRender(() => {
    this.loadRegistrations();
  });
}



  loadRegistrations(): void {
    this.registrationsLoading.set(true);
    this.registrationsError.set('');

    this.registrationService.getMyRegistrations().subscribe({
      next: response => {
        this.registrations.set(response.data ?? []);
        this.registrationsLoading.set(false);
      },
      error: error => {
        console.error('Katılım kayıtları yüklenemedi:', error);

        this.registrationsError.set(
          'Etkinlik kayıtların yüklenirken bir hata oluştu.'
        );

        this.registrationsLoading.set(false);
      }
    });
  }

  // Giriş yapan kullanıcının değerlendirmelerini API'den getirir
  loadReviews(): void {
    this.reviewsLoading.set(true);
    this.reviewsError.set('');

    this.reviewService.getMyReviews().subscribe({
      next: response => {
        // Backend'den gelen değerlendirmeleri saklıyoruz
        this.reviews.set(response.data ?? []);

        // Yükleme işlemi tamamlandı
        this.reviewsLoading.set(false);
      },

      error: error => {
        console.error('Değerlendirmeler yüklenemedi:', error);

        this.reviewsError.set(
          'Değerlendirmelerin yüklenirken bir hata oluştu.'
        );

        this.reviewsLoading.set(false);
      }
    });
  }


openCancelModal(registration: Registration): void {
  if (
    registration.status === 'CANCELLED' ||
    this.cancellingRegistrationId() !== null
  ) {
    return;
  }

  this.cancellationError.set('');
  this.registrationToCancel.set(registration);
}

closeCancelModal(): void {
  if (this.cancellingRegistrationId() !== null) {
    return;
  }

  this.registrationToCancel.set(null);
}

confirmCancellation(): void {
  const registration = this.registrationToCancel();

  if (!registration || this.cancellingRegistrationId() !== null) {
    return;
  }

  this.cancellingRegistrationId.set(registration.registration_id);
  this.cancellationError.set('');

  this.registrationService
    .cancelRegistration(
      registration.event_id,
      registration.registration_id
    )
    .subscribe({
      next: () => {
        this.cancellingRegistrationId.set(null);
        this.registrationToCancel.set(null);
        this.loadRegistrations();
      },
      error: error => {
        console.error('Katılım iptal hatası:', error);

        this.cancellationError.set(
          error.error?.message ||
          'Katılım kaydı iptal edilemedi.'
        );

        this.cancellingRegistrationId.set(null);
        this.registrationToCancel.set(null);
      }
    });
}

  selectReviewFilter(filter: ReviewFilter): void {
    this.reviewFilter.set(filter);
  }

  selectEventFilter(filter: EventFilter): void {
    this.eventFilter.set(filter);
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update(value => !value);
  }


  // Sol menüden seçilen profil bölümünü açar
  selectSection(section: ProfileSection): void {
    this.activeSection.set(section);

    // Değerlendirmelerim sayfası açıldığında
    // kullanıcının güncel yorumlarını backend'den getiriyoruz
    if (section === 'reviews') {
      this.loadReviews();
    }
  }


  
logout(): void {
  this.auth.logout().subscribe({
    next: () => {
      this.router.navigate(['/login']);
    },
    error: err => {
      const message =
        err.error?.message ??
        err.message ??
        'Çıkış işlemi gerçekleştirilemedi.';

      alert(message);
    }
  });
}
}
