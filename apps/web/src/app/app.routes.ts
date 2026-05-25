import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/landing.component').then((m) => m.LandingComponent),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'tickets',
        loadComponent: () =>
          import('./pages/tickets/ticket-list.component').then((m) => m.TicketListComponent),
      },
      {
        path: 'tickets/new',
        loadComponent: () =>
          import('./pages/tickets/ticket-create.component').then((m) => m.TicketCreateComponent),
      },
      {
        path: 'tickets/:id',
        loadComponent: () =>
          import('./pages/tickets/ticket-detail.component').then((m) => m.TicketDetailComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
