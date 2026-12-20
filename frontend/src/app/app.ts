
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Auth } from './services/auth';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  auth = inject(Auth);
  private router = inject(Router);

  showLogoutModal = signal(false);

  openLogoutModal() {
    this.showLogoutModal.set(true);
  }

  closeLogoutModal() {
    this.showLogoutModal.set(false);
  }

 
confirmLogout(): void {
  this.auth.logout().subscribe({
    next: () => {
      this.closeLogoutModal();
      this.router.navigate(['/']);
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
