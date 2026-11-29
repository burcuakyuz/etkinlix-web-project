
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth, RegisterData } from '../../services/auth';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {
  private auth = inject(Auth);

  userData: RegisterData = {
    name: '',
    surname: '',
    email: '',
    phone: '',
    password: ''
  };

  message = signal('');
  isError = signal(false);
  isLoading = signal(false);

  onSubmit() {
    if (this.isLoading()) return;

    this.message.set('');
    this.isError.set(false);
    this.isLoading.set(true);

    this.auth.register(this.userData).subscribe({
      next: () => {
        this.message.set('Kayıt başarılı! Artık giriş yapabilirsiniz.');
        this.isError.set(false);
        this.isLoading.set(false);

        this.userData.password = '';
      },
      error: (error) => {
        this.isError.set(true);
        this.isLoading.set(false);

        if (error.status === 409) {
          this.message.set('Bu e-posta adresi zaten kayıtlı.');
        } else if (error.status === 400) {
          this.message.set('Lütfen girdiğiniz bilgileri kontrol edin.');
        } else {
          this.message.set('Kayıt sırasında bir hata oluştu.');
        }
      }
    });
  }
}
