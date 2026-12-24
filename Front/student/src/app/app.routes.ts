import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home.page').then(m => m.HomePage) },
  { path: 'requests', loadComponent: () => import('./features/requests/requests.page').then(m => m.FeaturePage) },
  { path: 'courses', loadComponent: () => import('./features/courses/courses.page').then(m => m.FeaturePage) },
  { path: '**', redirectTo: '' },
];
