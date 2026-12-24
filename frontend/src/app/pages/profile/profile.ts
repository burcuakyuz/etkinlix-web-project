
import { EventDataService } from '../../services/event-data';
import {
  Component,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Review, ReviewService } from '../../services/review';
import { Auth } from '../../services/auth';
import {
  Registration,
  RegistrationService
} from '../../services/registration';
import { DatePipe, DecimalPipe } from '@angular/common';

import {
  AdminService,
  AdminCategory
} from '../../services/admin';

import { UserInterestsService } from '../../services/user-interests';



type ProfileSection = 'general' | 'events' | 'reviews';

type EventFilter = 'all' | 'upcoming' | 'completed' | 'cancelled';

type ReviewFilter = 'all' | 'five' | 'other';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink,DatePipe, DecimalPipe],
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
  private readonly eventService = inject(EventDataService);
  private readonly route = inject(ActivatedRoute);
  private readonly registrationService = inject(RegistrationService);
// Değerlendirme verilerini backend'den almak için kullandığımız servis
private readonly reviewService = inject(ReviewService);
private readonly interestsService = inject(UserInterestsService);
private readonly adminService = inject(AdminService);
  readonly user = this.auth.currentUser;

  readonly activeSection = signal<ProfileSection>('general');
  readonly eventFilter = signal<EventFilter>('all');
  readonly reviewFilter = signal<ReviewFilter>('all');

readonly interestCategories = signal<AdminCategory[]>([]);
readonly selectedInterestIds = signal<number[]>([]);

readonly interestsLoading = signal(false);
readonly interestsSaving = signal(false);
readonly interestsError = signal('');
readonly interestsSuccess = signal('');


  // Kullanıcının backend'den gelen değerlendirmeleri
  readonly reviews = signal<Review[]>([]);

  // Değerlendirmeler yüklenirken gösterilecek durum
  readonly reviewsLoading = signal(false);

  // API isteği başarısız olursa hata mesajını tutar
  readonly reviewsError = signal('');

  // Düzenlenen değerlendirmenin ID'si
  readonly editingReviewId = signal<number | null>(null);

  // Düzenleme formundaki bilgiler
  readonly editReviewRating = signal(5);
  readonly editReviewComment = signal('');

  // Kaydetme durumu ve mesajlar
  readonly reviewSaving = signal(false);
  readonly reviewEditError = signal('');
  readonly reviewEditSuccess = signal('');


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
isCompleted(registration: Registration): boolean {
  const event = this.eventService.getById(registration.event_id);

  if (!event) {
    const date = registration.event?.event_date;

    if (!date) return false;

    return date < new Date().toLocaleDateString('en-CA');
  }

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
  readonly filteredRegistrations = computed(() => {
    const registrations = this.registrations();

if (this.eventFilter() === 'cancelled') {
  return this.registrations().filter(
    registration => registration.status === 'CANCELLED'
  );
}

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
    registration =>
      registration.status !== 'CANCELLED' &&
      this.isCompleted(registration)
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

 
readonly completedRegistrations = computed(() =>
  this.registrations().filter(
    registration =>
      registration.status !== 'CANCELLED' &&
      this.isCompleted(registration)
  ).length
);



// Kullanıcıya özel verileri yalnızca tarayıcı açıldıktan sonra yükler.

constructor() {
  afterNextRender(() => {
   
const section = this.route.snapshot.queryParamMap.get('section');

if (section === 'events' || section === 'reviews') {
  this.selectSection(section);
}

    this.loadRegistrations();
    this.loadInterests();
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

  // Kullanıcı Düzenle butonuna bastığında
  startEditReview(review: Review): void {
    this.editingReviewId.set(review.review_id);
    this.editReviewRating.set(review.rating);
    this.editReviewComment.set(review.comment ?? '');

    this.reviewEditError.set('');
    this.reviewEditSuccess.set('');
  }

  // Düzenleme işleminden vazgeçildiğinde
  cancelEditReview(): void {
    if (this.reviewSaving()) return;

    this.editingReviewId.set(null);
    this.reviewEditError.set('');
  }

  // Düzenlenen değerlendirmeyi backend'e kaydeder
  saveEditedReview(review: Review): void {
    if (this.reviewSaving()) return;

    const rating = this.editReviewRating();
    const comment = this.editReviewComment().trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      this.reviewEditError.set('Lütfen 1 ile 5 arasında puan seç.');
      return;
    }

    if ([...comment].length > 1000) {
      this.reviewEditError.set('Yorum en fazla 1000 karakter olabilir.');
      return;
    }

    this.reviewSaving.set(true);
    this.reviewEditError.set('');
    this.reviewEditSuccess.set('');

    this.reviewService.updateReview(
      review.event_id,
      review.review_id,
      rating,
      comment
    ).subscribe({
      next: response => {
        // Güncellenen yorumu mevcut listeye yansıt
        this.reviews.update(reviews =>
          reviews.map(item =>
            item.review_id === review.review_id
              ? {
                  ...item,
                  rating: response.data.rating,
                  comment: response.data.comment
                }
              : item
          )
        );

        this.editingReviewId.set(null);
        this.reviewSaving.set(false);
        this.reviewEditSuccess.set('Değerlendirmen başarıyla güncellendi.');
      },
      error: error => {
        console.error('Değerlendirme güncelleme hatası:', error);

        this.reviewEditError.set(
          error.error?.message ??
          'Değerlendirme güncellenemedi.'
        );

        this.reviewSaving.set(false);
      }
    });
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

loadInterests(): void {
  this.interestsLoading.set(true);
  this.interestsError.set('');

  this.adminService.categories().subscribe({
    next: response => {
      this.interestCategories.set(response.data ?? []);

      this.interestsService.getMyInterests().subscribe({
        next: result => {
          this.selectedInterestIds.set(
            result.data?.category_ids ?? []
          );
          this.interestsLoading.set(false);
        },
        error: err => {
          this.interestsError.set(
            err.error?.message ?? 'İlgi alanların yüklenemedi.'
          );
          this.interestsLoading.set(false);
        }
      });
    },
    error: err => {
      this.interestsError.set(
        err.error?.message ?? 'Kategoriler yüklenemedi.'
      );
      this.interestsLoading.set(false);
    }
  });
}

toggleInterest(categoryId: number): void {
  if (this.interestsSaving()) return;

  this.interestsSuccess.set('');

  this.selectedInterestIds.update(ids =>
    ids.includes(categoryId)
      ? ids.filter(id => id !== categoryId)
      : [...ids, categoryId]
  );
}

saveInterests(): void {
  if (this.interestsSaving()) return;

  this.interestsSaving.set(true);
  this.interestsError.set('');
  this.interestsSuccess.set('');

  this.interestsService.saveMyInterests(
    this.selectedInterestIds()
  ).subscribe({
    next: response => {
      this.selectedInterestIds.set(response.data.category_ids);
      this.interestsSaving.set(false);
      this.interestsSuccess.set('İlgi alanların başarıyla kaydedildi.');
    },
    error: err => {
      this.interestsSaving.set(false);
      this.interestsError.set(
        err.error?.message ?? 'İlgi alanların kaydedilemedi.'
      );
    }
  });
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
