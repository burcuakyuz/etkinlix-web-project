
import { CommonModule } from '@angular/common';

import {
  Component,
  inject,
  signal,
  computed,
  PLATFORM_ID
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Registration,
  RegistrationService
} from '../../services/registration';

import {
  Payment as PaymentInfo,
  PaymentService
} from '../../services/payment';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './payment.html',
  styleUrl: './payment.css'
})
export class Payment {

  private readonly route = inject(ActivatedRoute);
  private readonly registrationService = inject(RegistrationService);
  private readonly paymentService = inject(PaymentService);


private readonly platformId = inject(PLATFORM_ID);

eventId = 0;
registrationId = 0;


  readonly registration = signal<Registration | null>(null);

readonly ticketQuantity = computed(() => {
  const quantity = this.registration()?.quantity;

  return Number.isInteger(quantity) && quantity! > 0
    ? quantity!
    : 1;
});

readonly unitTicketPrice = computed(() => {
  return Number(this.registration()?.ticket?.price ?? 0);
});

readonly totalTicketPrice = computed(() => {
  return this.unitTicketPrice() * this.ticketQuantity();
});

  readonly payment = signal<PaymentInfo | null>(null);

  readonly loading = signal(true);
  readonly processing = signal(false);

  readonly errorMessage = signal('');
  readonly successMessage = signal('');


constructor() {
  // URL parametrelerini tarayıcı tarafında takip eder.
  if (isPlatformBrowser(this.platformId)) {
    this.route.paramMap.subscribe(params => {
      this.eventId = Number(params.get('eventId'));
      this.registrationId = Number(params.get('registrationId'));

      this.registration.set(null);
      this.payment.set(null);
      this.errorMessage.set('');
      this.successMessage.set('');

      this.loadPaymentDetails();
    });
  }
}


  // Katılım ve ödeme bilgilerini backend'den getirir
  loadPaymentDetails(): void {

    if (
      !Number.isSafeInteger(this.eventId) ||
      this.eventId <= 0 ||
      !Number.isSafeInteger(this.registrationId) ||
      this.registrationId <= 0
    ) {
      this.errorMessage.set('Geçersiz ödeme bağlantısı.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    this.registrationService.getMyRegistrations().subscribe({
      next: (response) => {

        const selectedRegistration = response.data.find(
          item =>
            item.registration_id === this.registrationId &&
            item.event_id === this.eventId
        );

        if (!selectedRegistration) {
          this.errorMessage.set(
            'Bu katılım kaydı hesabında bulunamadı.'
          );
          this.loading.set(false);
          return;
        }

        this.registration.set(selectedRegistration);
        this.loadPaymentStatus();
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage.set(this.getErrorMessage(error));
        this.loading.set(false);
      }
    });
  }

  // Mevcut ödeme durumunu sorgular
  loadPaymentStatus(): void {

    this.paymentService.getPayment(
      this.eventId,
      this.registrationId
    ).subscribe({
      next: (response) => {
        this.payment.set(response.data);
        this.loading.set(false);
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage.set(this.getErrorMessage(error));
        this.loading.set(false);
      }
    });
  }

  // Test ödeme işlemini PENDING durumunda başlatır
  startPayment(): void {

    if (
      this.processing() ||
      this.loading() ||
      this.registration()?.status !== 'PENDING'
    ) {
      return;
    }

    this.processing.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.paymentService.startPayment(
      this.eventId,
      this.registrationId
    ).subscribe({
      next: (response) => {
        this.payment.set(response.data);
        this.processing.set(false);

        this.successMessage.set(
          'Test ödemesi başlatıldı. Şimdi işlemi tamamlayabilirsin.'
        );
      },

      error: (error: HttpErrorResponse) => {
        this.processing.set(false);
        this.errorMessage.set(this.getErrorMessage(error));
      }
    });
  }

  // Başlatılan test ödemesini başarılı olarak sonuçlandırır
  completePayment(): void {

    if (
      this.processing() ||
      this.loading() ||
      this.payment()?.payment_status !== 'PENDING' ||
      this.payment()?.registration_status !== 'PENDING'
    ) {
      return;
    }

    this.processing.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.paymentService.simulatePayment(
      this.eventId,
      this.registrationId,
      'SUCCESS'
    ).subscribe({
      next: (response) => {

        this.payment.set(response.data);

        if (
          response.data.payment_status === 'SUCCESS' &&
          response.data.registration_status === 'CONFIRMED'
        ) {
          this.registration.update(current =>
            current
              ? { ...current, status: 'CONFIRMED' }
              : current
          );

          this.successMessage.set(
            'Test ödemesi başarılı! Katılım kaydın onaylandı.'
          );
        }

        this.processing.set(false);
      },

      error: (error: HttpErrorResponse) => {
        this.processing.set(false);
        this.errorMessage.set(this.getErrorMessage(error));
      }
    });
  }

  // Backend'den gelen hata mesajlarını kullanıcıya gösterir
  private getErrorMessage(error: HttpErrorResponse): string {

    if (error.status === 0) {
      return 'Backend bağlantısı kurulamadı.';
    }

    return (
      error.error?.message ||
      'İşlem sırasında bir hata oluştu.'
    );
  }
}
