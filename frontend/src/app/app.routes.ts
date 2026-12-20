
import { Routes } from '@angular/router';

import { Home } from './pages/home/home';
import { Register } from './pages/register/register';
import { Login } from './pages/login/login';
import { Events } from './pages/events/events';
import { EventDetail } from './pages/event-detail/event-detail';
import { Profile } from './pages/profile/profile';
import { Payment } from './pages/payment/payment';
import { Admin } from './pages/admin/admin';
import { adminGuard } from './guards/admin.guard';


export const routes: Routes = [
  { path: '', component: Home },
  { path: 'register', component: Register },
  { path: 'login', component: Login },
  { path: 'events', component: Events },
  {
    path: 'event-detail/:id',
    component: EventDetail
  },
  {
    path: 'payment/:eventId/:registrationId',
    component: Payment
  },
  { path: 'profile', component: Profile },
 
{
  path: 'admin',
  component: Admin,
  canActivate: [adminGuard]
},

  { path: '**', redirectTo: '' }
];
