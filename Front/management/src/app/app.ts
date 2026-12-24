import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'portal-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <a class="skip" href="#content">انتقل إلى المحتوى</a>
    <header>
      <a routerLink="/" class="brand">إدارة الكلية</a>
      <nav aria-label="التنقل الرئيسي">
        <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">الرئيسية</a>
        <a routerLink="/review" routerLinkActive="current" ariaCurrentWhenActive="page">مراجعة الطلبات</a>
        <a routerLink="/academic" routerLinkActive="current" ariaCurrentWhenActive="page">الشؤون الأكاديمية</a>
      </nav>
    </header>
    <main id="content" tabindex="-1"><router-outlet /></main>
  `,
})
export class App {}
