
import {
  Component,
  computed,
  effect,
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
  Router,
  RouterLink
} from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';

import { EventDataService } from '../../services/event-data';
import { RegistrationService } from '../../services/registration';
import { Auth } from '../../services/auth';

import {
  EventReview,
  ReviewService
} from '../../services/review';

// Tarihlerin Türkçe gösterilmesini sağlar.
registerLocaleData(localeTr);

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.css'
})
export class EventDetail {

  // ==========================================
  // 1. SERVİSLER
  // ==========================================

  // Sayfadaki etkinlik ID'sini URL'den almak için
  private readonly route = inject(ActivatedRoute);

  // Giriş sayfasına yönlendirme işlemleri için
  private readonly router = inject(Router);

  // Kullanıcının oturum bilgilerini kontrol eder
  private readonly auth = inject(Auth);

  // Etkinlik bilgilerini getirir
  private readonly eventService = inject(EventDataService);

  // Etkinliğe katılım kayıtlarını yönetir
  private readonly registrationService = inject(RegistrationService);

  // Yorumları listelemek ve yeni yorum göndermek için
  private readonly reviewService = inject(ReviewService);


  // ==========================================
  // 2. ETKİNLİK BİLGİLERİ
  // ==========================================

  /*
   * URL'deki etkinlik ID'sini takip ediyoruz.
   *
   * Örneğin:
   * /events/1
   * /events/2
   *
   * URL değiştiğinde ilgili etkinlik seçilir.
   */
  private readonly routeParams = toSignal(
    this.route.paramMap,
    {
      initialValue: this.route.snapshot.paramMap
    }
  );

  // URL'deki etkinlik ID'si
  readonly eventId = computed(() =>
    Number(this.routeParams().get('id'))
  );

  /*
   * Etkinlik bilgilerini EventDataService üzerinden alır.
   * Mevcut etkinlik listeleme sistemimizi kullanmaya devam ediyoruz.
   */
  readonly event = computed(() => {
    const id = this.eventId();

    if (!Number.isInteger(id) || id <= 0) {
      return undefined;
    }

    return this.eventService.getById(id);
  });


  // ==========================================
  // 3. BİLET SEÇİMİ
  // ==========================================

  // Kullanıcının seçtiği biletin ID'si
  readonly selectedTicketId = signal<number | null>(null);

  // Seçilen biletin tüm bilgilerini bulur
  readonly selectedTicket = computed(() => {
    const currentEvent = this.event();

    return currentEvent?.tickets.find(
      ticket => ticket.ticket_id === this.selectedTicketId()
    );
  });

  // Kullanıcı bir bilete tıkladığında seçimi günceller
  selectTicket(ticketId: number): void {
    this.selectedTicketId.set(ticketId);
  }


  // ==========================================
  // 4. ETKİNLİĞE KATILIM KAYDI
  // ==========================================

  // Katılım isteğinin devam edip etmediği
  readonly joining = signal(false);

  // Katılım işleminin sonuç mesajı
  readonly joinMessage = signal('');

  // Sonuç mesajının hata olup olmadığını belirtir
  readonly joinError = signal(false);

  /*
   * Kullanıcı seçtiği biletle etkinliğe kayıt oluşturur.
   * İşlem POST /events/:eventId/registrations API'sine gider.
   *
   * Kayıt oluşturulması ödeme tamamlandığı anlamına gelmez.
   */
  joinEvent(): void {
    if (this.joining()) {
      return;
    }

    const currentEvent = this.event();
    const ticket = this.selectedTicket();

    // Önceki işlem mesajlarını temizliyoruz.
    this.joinMessage.set('');
    this.joinError.set(false);

    // Etkinlik ve bilet kontrolü
    if (!currentEvent || !ticket) {
      this.joinError.set(true);
      this.joinMessage.set('Lütfen bir bilet türü seçin.');
      return;
    }

    // Kullanıcı giriş yapmamışsa giriş sayfasına yönlendiriyoruz.
    if (!this.auth.currentUser()) {
      this.router.navigate(['/login']);
      return;
    }

    // Kontenjan kontrolü
    if (ticket.remaining <= 0) {
      this.joinError.set(true);
      this.joinMessage.set(
        'Bu bilet türünün kontenjanı dolmuş.'
      );
      return;
    }

    this.joining.set(true);

    // Seçilen etkinlik ve bilet bilgilerini backend'e gönderiyoruz.
    this.registrationService.register(
      currentEvent.event_id,
      ticket.ticket_id
    ).subscribe({

next: response => {
  this.joining.set(false);

  if (response.success && response.data?.registration_id) {

    // Oluşturulan gerçek katılım kaydıyla ödeme sayfasına gider.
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


  // ==========================================
  // 5. HAVA DURUMU
  // ==========================================

  /*
   * Şimdilik örnek hava durumu gösteriyoruz.
   * Gerçek hava durumu entegrasyonu henüz yapılmadı.
   */
  readonly weather = {
    status: 'demo',
    temperature: 12,
    condition: 'Parçalı bulutlu',
    city: 'Ankara',
    warning: 'Etkinlik günü için hava koşullarını kontrol edin.'
  };

  // Hava durumuyla ilgili bilgilendirme metnini döndürür
  getWeatherWarning(): string {
    return this.weather.warning;
  }


  // ==========================================
  // 6. DEĞERLENDİRME FORMU
  // ==========================================

  // Kullanıcının seçtiği yıldız puanı
  readonly selectedRating = signal(0);

  // Kullanıcının yazdığı yorum
  readonly reviewText = signal('');

  // Yıldızları HTML'de oluşturmak için kullanılır
  readonly ratingOptions = [1, 2, 3, 4, 5];

  // Yorum gönderme işleminin devam edip etmediği
  readonly reviewSubmitting = signal(false);

  // Yorum gönderme sonucunda gösterilecek mesaj
  readonly reviewMessage = signal('');

  // Sonuç mesajının hata olup olmadığını belirtir
  readonly reviewError = signal(false);

  // Kullanıcı bir yıldız seçtiğinde puanı günceller
  selectRating(rating: number): void {
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
      this.selectedRating.set(rating);
    }
  }

  // Kullanıcının yazdığı yorum metnini saklar
  updateReview(text: string): void {
    this.reviewText.set(text);
  }


  // ==========================================
  // 7. GERÇEK ETKİNLİK YORUMLARI
  // ==========================================

  // Etkinliğe ait gerçek kullanıcı yorumları
  readonly eventReviews = signal<EventReview[]>([]);

  // Toplam değerlendirme sayısı
  readonly reviewCount = signal(0);

  // Backend tarafından hesaplanan ortalama yıldız puanı
  readonly averageEventRating = signal<number | null>(null);

  // Yorumların yüklenme durumu
  readonly eventReviewsLoading = signal(false);

  // Yorumlar getirilemezse gösterilecek hata mesajı
  readonly eventReviewsError = signal('');

  /*
   * Bir etkinliğin herkese açık değerlendirmelerini getirir.
   *
   * GET /events/:eventId/reviews
   *
   * Backend yorumları ve ortalama puanı birlikte döndürür.
   */
  loadEventReviews(eventId: number): void {
    this.eventReviewsLoading.set(true);
    this.eventReviewsError.set('');

    // Yeni bir etkinliğe geçildiğinde eski yorumları temizliyoruz.
    this.eventReviews.set([]);
    this.reviewCount.set(0);
    this.averageEventRating.set(null);

    this.reviewService.getEventReviews(eventId).subscribe({
      next: response => {
        // Kullanıcı bu sırada başka etkinliğe geçtiyse
        // eski etkinliğin yanıtını göstermiyoruz.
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

        console.error('Etkinlik değerlendirmeleri alınamadı:', error);

        this.eventReviewsError.set(
          'Etkinlik değerlendirmeleri yüklenemedi.'
        );

        this.eventReviewsLoading.set(false);
      }
    });
  }


  // ==========================================
  // 8. DEĞERLENDİRME GÖNDERME
  // ==========================================

  /*
   * Kullanıcının seçtiği yıldız puanını ve yorumunu
   * backend'e kaydeder.
   *
   * POST /events/:eventId/reviews
   *
   * Backend şu kontrolleri yapar:
   * - Etkinlik COMPLETED durumunda olmalı.
   * - Etkinliğin bitiş zamanı geçmiş olmalı.
   * - Kullanıcının CONFIRMED katılım kaydı bulunmalı.
   * - Aynı kullanıcı etkinliği daha önce değerlendirmemiş olmalı.
   */
  submitReview(): void {
    if (this.reviewSubmitting()) {
      return;
    }

    const currentEvent = this.event();
    const rating = this.selectedRating();
    const comment = this.reviewText().trim();

    // Önceki mesajları temizliyoruz.
    this.reviewMessage.set('');
    this.reviewError.set(false);

    if (!currentEvent) {
      this.reviewError.set(true);
      this.reviewMessage.set('Etkinlik bulunamadı.');
      return;
    }

    // Oturum kontrolü
    if (!this.auth.currentUser()) {
      this.router.navigate(['/login']);
      return;
    }

    // Puan kontrolü
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      this.reviewError.set(true);
      this.reviewMessage.set(
        'Lütfen 1 ile 5 arasında yıldız seç.'
      );
      return;
    }

    // Maksimum yorum uzunluğu
    if ([...comment].length > 1000) {
      this.reviewError.set(true);
      this.reviewMessage.set(
        'Yorum en fazla 1000 karakter olabilir.'
      );
      return;
    }

    this.reviewSubmitting.set(true);

    // Değerlendirmeyi backend'e gönderiyoruz.
    this.reviewService.createReview(
      currentEvent.event_id,
      rating,
      comment
    ).subscribe({
      next: response => {
        this.reviewSubmitting.set(false);

        if (response.success) {
          // Başarılı gönderimden sonra formu temizliyoruz.
          this.selectedRating.set(0);
          this.reviewText.set('');

          this.reviewMessage.set(
            'Değerlendirmen başarıyla kaydedildi!'
          );
          this.reviewError.set(false);

          // Yeni yorumu listede göstermek için verileri yeniliyoruz.
          this.loadEventReviews(currentEvent.event_id);
        } else {
          this.reviewError.set(true);
          this.reviewMessage.set(
            response.message || 'Değerlendirme kaydedilemedi.'
          );
        }
      },

      error: (error: HttpErrorResponse) => {
        this.reviewSubmitting.set(false);
        this.reviewError.set(true);

        // Backend'in döndürdüğü hata mesajlarını gösteriyoruz.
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


  // ==========================================
  // 9. SAYFA AÇILDIĞINDA YORUMLARI YÜKLEME
  // ==========================================

  constructor() {
    /*
     * URL'deki etkinlik değiştiğinde ilgili değerlendirmeleri
     * otomatik olarak yeniden getiriyoruz.
     *
     * Örneğin /events/1 sayfasından /events/2 sayfasına
     * geçildiğinde doğru yorumlar yüklenir.
     */
    effect(() => {
      const id = this.eventId();

      if (Number.isInteger(id) && id > 0) {
        this.loadEventReviews(id);
      }
    });
  }
}
