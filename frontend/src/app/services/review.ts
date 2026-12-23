
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

/*
 * KULLANICININ KENDİ DEĞERLENDİRMELERİ
 *
 * Profilim → Değerlendirmelerim bölümünde kullanılır.
 * Backend'den gelen yorum ve etkinlik bilgilerini tanımlar.
 */
export interface Review {
  review_id: number;
  event_id: number;
  rating: number;
  comment: string | null;
  created_at: string;

  // Değerlendirmenin ait olduğu etkinlik
  event?: {
    event_id: number;
    title: string;
    event_date: string;
  };
}

/*
 * Kullanıcının kendi değerlendirmelerini listeleyen
 * API yanıtının veri yapısı.
 */
export interface ReviewResponse {
  success: boolean;
  data: Review[];
  message?: string;
}

/*
 * ETKİNLİĞE AİT DEĞERLENDİRMELER
 *
 * Etkinlik detay sayfasında kullanılır.
 * Backend, yorum sahibinin adını da gönderir.
 */
export interface EventReview {
  review_id: number;
  rating: number;
  comment: string | null;
  created_at: string;

  // Yorumu oluşturan katılımcının adı
  author?: {
    name: string;
  };
}

/*
 * Bir etkinliğe ait değerlendirmelerin API yanıtı.
 *
 * reviews: Etkinliğin yorumları
 * count: Toplam değerlendirme sayısı
 * average_rating: Ortalama yıldız puanı
 */
export interface EventReviewsResponse {
  success: boolean;

  data: {
    reviews: EventReview[];
    count: number;
    average_rating: number | null;
  };

  message?: string;
}

/*
 * Yeni değerlendirme oluşturma işleminin API yanıtı.
 */
export interface CreateReviewResponse {
  success: boolean;
  data: Review;
  message?: string;
}

export interface UpdateReviewResponse {
  success: boolean;
  data: Review;
  average_rating?: number | null;
  message?: string;
}

/*
 * REVIEW SERVICE
 *
 * Angular frontend ile Express backend arasındaki
 * değerlendirme işlemlerini yönetir.
 *
 * 1. Kullanıcının kendi yorumlarını getirir.
 * 2. Yeni değerlendirme oluşturur.
 * 3. Bir etkinliğin herkese açık yorumlarını getirir.
 */
@Injectable({
  providedIn: 'root'
})
export class ReviewService {

  // Backend'e HTTP istekleri göndermemizi sağlar
  private readonly http = inject(HttpClient);

  // Express API adresimiz
  private readonly apiUrl = 'http://localhost:3000';

  /*
   * Giriş yapan kullanıcının JWT token'ını
   * Authorization başlığına ekler.
   *
   * Yalnızca kimlik doğrulaması gereken
   * API isteklerinde kullanılır.
   */
  private getAuthHeaders(): HttpHeaders {
    const token = sessionStorage.getItem('etkinlix_token');

    return new HttpHeaders({
      Authorization: `Bearer ${token ?? ''}`
    });
  }

  /*
   * 1. KULLANICININ KENDİ DEĞERLENDİRMELERİ
   *
   * GET /users/me/reviews
   *
   * Profilim → Değerlendirmelerim bölümünde
   * kullanıcının verdiği puanları ve yorumları getirir.
   */
  getMyReviews(): Observable<ReviewResponse> {

    return this.http.get<ReviewResponse>(
      `${this.apiUrl}/users/me/reviews`,
      {
        headers: this.getAuthHeaders()
      }
    );
  }

  /*
   * 2. YENİ DEĞERLENDİRME OLUŞTURMA
   *
   * POST /events/:eventId/reviews
   *
   * Kullanıcının seçtiği yıldız puanını ve
   * yazdığı yorumu backend'e gönderir.
   *
   * Backend şu şartları kontrol eder:
   * - Kullanıcı giriş yapmış olmalı.
   * - Puan 1 ile 5 arasında olmalı.
   * - Yorum en fazla 1000 karakter olmalı.
   * - Etkinlik tamamlanmış olmalı.
   * - Kullanıcının onaylı katılım kaydı bulunmalı.
   * - Aynı etkinlik daha önce değerlendirilmemiş olmalı.
   */
  createReview(
    eventId: number,
    rating: number,
    comment: string
  ): Observable<CreateReviewResponse> {

    return this.http.post<CreateReviewResponse>(
      `${this.apiUrl}/events/${eventId}/reviews`,
      {
        rating,
        comment: comment.trim()
      },
      {
        headers: this.getAuthHeaders()
      }
    );
  }

  /*
   * 3. ETKİNLİĞİN TÜM DEĞERLENDİRMELERİ
   *
   * GET /events/:eventId/reviews
   *
   * Etkinlik detay sayfasında diğer katılımcıların
   * yorumlarını, yıldız puanlarını ve ortalama
   * değerlendirme puanını getirir.
   *
   * Bu endpoint herkese açıktır.
   * Kullanıcının giriş yapması gerekmez.
   */
  getEventReviews(
    eventId: number
  ): Observable<EventReviewsResponse> {

    return this.http.get<EventReviewsResponse>(
      `${this.apiUrl}/events/${eventId}/reviews`
    );
  }

updateReview(
  eventId: number,
  reviewId: number,
  rating: number,
  comment: string
): Observable<UpdateReviewResponse> {

  return this.http.patch<UpdateReviewResponse>(
    `${this.apiUrl}/events/${eventId}/reviews/${reviewId}`,
    {
      rating,
      comment: comment.trim()
    },
    {
      headers: this.getAuthHeaders()
    }
  );
}
}
