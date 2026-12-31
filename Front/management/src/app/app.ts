import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './platform/auth.service';

@Component({
  selector: 'portal-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <a class="skip" href="#content">انتقل إلى المحتوى الرئيسي</a>

    @if (isLoginRoute()) {
      <main id="content" tabindex="-1"><router-outlet /></main>
    } @else {
      <div class="shell">
        <aside class="sidebar" aria-label="القائمة الجانبية لإدارة الكلية">
          <a routerLink="/" class="brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-title">إدارة الكلية</span>
              <span class="brand-sub">النظام الإداري الأكاديمي</span>
            </span>
          </a>

          @if (auth.user(); as user) {
            <div class="sidebar-user" aria-label="معلومات الحساب الحالي">
              <div class="user-head">
                <span class="user-avatar" aria-hidden="true">{{ initial(user.displayNameAr) }}</span>
                <div class="user-meta">
                  <strong>{{ user.displayNameAr }}</strong>
                  <span class="user-role">{{ user.roleLabelAr }} · <bdi class="code-ltr" dir="ltr">{{ user.role }}</bdi></span>
                </div>
              </div>
              @if (user.isSyntheticDemo) {
                <span class="demo-tag">بيئة تطوير اصطناعية</span>
              }
            </div>
          }

          <nav class="side-nav" aria-label="التنقل الرئيسي">
            <span class="side-label">العمليات الإدارية</span>
            <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>
              <span>لوحة المتابعة</span>
            </a>
            <a routerLink="/review" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
              <span>مراجعة الطلبات والأصول</span>
            </a>
            <a routerLink="/academic" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              <span>الشؤون الأكاديمية</span>
            </a>
            <a routerLink="/operations" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <span>المجموعات والعلامات والوثائق</span>
            </a>
            <a routerLink="/chat" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              <span>المراسلات الداخلية</span>
            </a>
            <a routerLink="/lab-groups" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/></svg>
              <span>غروبات العملي</span>
            </a>
            <a routerLink="/staff-admin" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <span>الحسابات والصلاحيات</span>
            </a>
            <a routerLink="/smart-hub" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l2.5 2.5"/></svg>
              <span>المركز الذكي</span>
            </a>
          </nav>

          <div class="sidebar-foot">
            @if (auth.readiness(); as r) {
              <div class="db-chip" [class.ok]="r.database === 'connected'" [class.bad]="r.database !== 'connected'">
                <span class="db-dot" aria-hidden="true"></span>
                @if (r.database === 'connected') {
                  <span><bdi class="code-ltr" dir="ltr">MongoDB {{ r.mongoVersion }}</bdi> · متصل</span>
                } @else {
                  <span>قاعدة البيانات غير متصلة</span>
                }
              </div>
            }

            @if (auth.user()) {
              <button type="button" class="btn-sidebar" (click)="logout()">تسجيل الخروج</button>
            } @else {
              <a routerLink="/login" class="btn-sidebar" style="text-align:center;">تسجيل الدخول</a>
            }
          </div>
          <div class="sidebar-watermark" aria-hidden="true">ITE</div>
        </aside>

        <div class="workspace">
          <div class="mobile-bar">
            <a routerLink="/" class="brand-title">إدارة الكلية</a>
            <button type="button" class="mobile-menu-btn" [attr.aria-expanded]="mobileOpen()" aria-controls="mgmt-mobile-drawer" (click)="mobileOpen.set(!mobileOpen())">
              {{ mobileOpen() ? 'إغلاق' : 'القائمة' }}
            </button>
          </div>

          <nav id="mgmt-mobile-drawer" class="mobile-drawer" [class.open]="mobileOpen()" aria-label="التنقل على الجوال">
            @if (auth.user(); as user) {
              <div class="sidebar-user" style="margin-bottom:0.75rem;">
                <div class="user-head">
                  <span class="user-avatar" aria-hidden="true">{{ initial(user.displayNameAr) }}</span>
                  <div class="user-meta">
                    <strong>{{ user.displayNameAr }}</strong>
                    <span class="user-role">{{ user.roleLabelAr }} · <bdi class="code-ltr" dir="ltr">{{ user.role }}</bdi></span>
                  </div>
                </div>
              </div>
            }
            <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" class="nav-item" (click)="mobileOpen.set(false)">لوحة المتابعة</a>
            <a routerLink="/review" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">مراجعة الطلبات والأصول</a>
            <a routerLink="/academic" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">الشؤون الأكاديمية</a>
            <a routerLink="/operations" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">المجموعات والعلامات والوثائق</a>
            <a routerLink="/chat" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">المراسلات الداخلية</a>
            <a routerLink="/lab-groups" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">غروبات العملي</a>
            <a routerLink="/staff-admin" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">الحسابات والصلاحيات</a>
            <a routerLink="/smart-hub" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">المركز الذكي</a>
            @if (auth.user()) {
              <button type="button" class="btn-sidebar" style="margin-top:0.5rem;" (click)="logout()">تسجيل الخروج</button>
            } @else {
              <a routerLink="/login" class="btn-sidebar" style="display:block;text-align:center;margin-top:0.5rem;" (click)="mobileOpen.set(false)">تسجيل الدخول</a>
            }
          </nav>

          <header class="topbar">
            <div class="topbar-title">
              <span>كلية الهندسة المعلوماتية</span>
              <span class="dot-sep">•</span>
              <span>العام الدراسي <span class="kufi-date">2026–2027</span></span>
            </div>
            <div class="topbar-actions">
              <span class="portal-badge"><bdi class="code-ltr" dir="ltr">ITE</bdi> · النظام الإداري</span>
            </div>
          </header>

          <main id="content" class="content" tabindex="-1">
            <router-outlet />
          </main>

          <div class="ite-watermark" aria-hidden="true">
            <div class="ite-ring">
              <span class="ite-watermark-code">ITE</span>
              <span class="ite-watermark-sub">Information Technology<br>Engineering</span>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class App implements OnInit {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly mobileOpen = signal(false);
  readonly isLoginRoute = signal(false);

  constructor() {
    this.isLoginRoute.set(this.router.url.startsWith('/login'));
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
      this.isLoginRoute.set(this.router.url.startsWith('/login'));
      this.mobileOpen.set(false);
    });
  }

  initial(name: string): string {
    const clean = name.trim().replace(/^د\.\s*/, '');
    return clean.charAt(0) || 'م';
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.auth.checkReadiness(), this.auth.restoreSession()]);
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
