
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private auth = inject(Auth);
  private router = inject(Router);

  email = '';
  password = '';

  message = signal('');
  isError = signal(false);
  isLoading = signal(false);

  onSubmit() {
    if (this.isLoading()) return;

    this.message.set('');
    this.isError.set(false);
    this.isLoading.set(true);

    this.auth.login(this.email, this.password).subscribe({

next: (response) => {

  // Oturum bilgilerini kaydet
  this.auth.setSession(response.token, response.user);

  this.message.set('Giriş başarılı! Hoş geldiniz.');
  this.isError.set(false);
  this.isLoading.set(false);

  // Şifre alanını temizle
  this.password = '';

  // Kullanıcıyı profil sayfasına yönlendir
  this.router.navigate(['/profile']);
},

      error: (error) => {
        this.isError.set(true);
        this.isLoading.set(false);

        if (error.status === 400 || error.status === 401) {
          this.message.set('E-posta veya şifre hatalı.');
        } else {
          this.message.set('Giriş sırasında bir hata oluştu.');
        }
      }
    });
  }
}
