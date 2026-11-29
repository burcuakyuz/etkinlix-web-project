
import { Component, inject } from '@angular/core';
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

  message = '';
  isError = false;
  isLoading = false;

  onSubmit() {
    this.message = '';
    this.isLoading = true;

    this.auth.register(this.userData).subscribe({
      next: () => {
        this.message = 'Kayıt başarılı! Artık giriş yapabilirsiniz.';
        this.isError = false;
        this.isLoading = false;
      },
      error: (error) => {
        this.isError = true;
        this.isLoading = false;

        if (error.status === 409) {
          this.message = 'Bu e-posta adresi zaten kayıtlı.';
        } else {
          this.message = 'Kayıt sırasında bir hata oluştu.';
        }
      }
    });
  }
}
