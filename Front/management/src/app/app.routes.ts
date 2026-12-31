import { Routes } from '@angular/router';
import { authGuard } from './platform/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home.page').then(m => m.HomePage) },
  { path: 'login', loadComponent: () => import('./features/login/login.page').then(m => m.LoginPage) },
  { path: 'review', canActivate: [authGuard], loadComponent: () => import('./features/review/review.page').then(m => m.FeaturePage) },
  { path: 'academic', canActivate: [authGuard], loadComponent: () => import('./features/academic/academic.page').then(m => m.FeaturePage) },
  { path: 'operations', canActivate: [authGuard], loadComponent: () => import('./features/operations/operations.page').then(m => m.FeaturePage) },
  { path: 'staff-admin', canActivate: [authGuard], loadComponent: () => import('./features/staff-admin/staff-admin.page').then(m => m.FeaturePage) },
  { path: 'chat', canActivate: [authGuard], loadComponent: () => import('./features/chat/chat.page').then(m => m.FeaturePage) },
  { path: 'lab-groups', canActivate: [authGuard], loadComponent: () => import('./features/lab-groups/lab-groups.page').then(m => m.FeaturePage) },
  { path: 'smart-hub', canActivate: [authGuard], loadComponent: () => import('./features/smart-hub/smart-hub.page').then(m => m.FeaturePage) },
  { path: '**', redirectTo: '' },
];
