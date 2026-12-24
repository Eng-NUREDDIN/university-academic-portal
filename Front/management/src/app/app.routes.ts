import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home.page').then(m => m.HomePage) },
  { path: 'review', loadComponent: () => import('./features/review/review.page').then(m => m.FeaturePage) },
  { path: 'academic', loadComponent: () => import('./features/academic/academic.page').then(m => m.FeaturePage) },
  { path: '**', redirectTo: '' },
];
