
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';

import { Auth } from '../services/auth';

export const adminGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  // Sunucuda sessionStorage olmadığı için kontrolü tarayıcıya bırakıyoruz.
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  auth.restoreSession();

  const user = auth.currentUser();
  const token = sessionStorage.getItem('etkinlix_token');

  if (!user || !token) {
    return router.createUrlTree(['/login']);
  }

  if (user.role !== 'ADMIN') {
    return router.createUrlTree(['/']);
  }

  return true;
};
