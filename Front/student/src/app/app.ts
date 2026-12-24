import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'portal-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <a class="skip" href="#content">انتقل إلى المحتوى</a>
    <header>
      <a routerLink="/" class="brand">بوابة الطالب</a>
      <nav aria-label="التنقل الرئيسي">
        <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">الرئيسية</a>
        <a routerLink="/requests" routerLinkActive="current" ariaCurrentWhenActive="page">طلباتي</a>
        <a routerLink="/courses" routerLinkActive="current" ariaCurrentWhenActive="page">المقررات</a>
      </nav>
    </header>
    <main id="content" tabindex="-1"><router-outlet /></main>
  `,
})
export class App {}
