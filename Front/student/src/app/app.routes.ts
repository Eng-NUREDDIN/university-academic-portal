import { Routes } from '@angular/router';
import { authGuard } from './platform/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home.page').then(m => m.HomePage) },
  { path: 'login', loadComponent: () => import('./features/login/login.page').then(m => m.LoginPage) },
  { path: 'requests', canActivate: [authGuard], loadComponent: () => import('./features/requests/requests.page').then(m => m.FeaturePage) },
  { path: 'courses', canActivate: [authGuard], loadComponent: () => import('./features/courses/courses.page').then(m => m.FeaturePage) },
  { path: 'workgroups', canActivate: [authGuard], loadComponent: () => import('./features/workgroups/workgroups.page').then(m => m.FeaturePage) },
  { path: 'lab-groups', canActivate: [authGuard], loadComponent: () => import('./features/lab-groups/lab-groups.page').then(m => m.FeaturePage) },
  { path: 'grades', canActivate: [authGuard], loadComponent: () => import('./features/grades/grades.page').then(m => m.FeaturePage) },
  { path: 'documents', canActivate: [authGuard], loadComponent: () => import('./features/documents/documents.page').then(m => m.FeaturePage) },
  { path: 'smart-hub', canActivate: [authGuard], loadComponent: () => import('./features/smart-hub/smart-hub.page').then(m => m.FeaturePage) },
  { path: '**', redirectTo: '' },
];
