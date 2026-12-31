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
        <aside class="sidebar" aria-label="القائمة الجانبية لبوابة الطالب">
          <a routerLink="/" class="brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-title">بوابة الطالب</span>
              <span class="brand-sub">النظام الجامعي المتكامل</span>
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
            <span class="side-label">المساحة الأكاديمية</span>
            <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>
              <span>الرئيسية</span>
            </a>
            <a routerLink="/requests" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>
              <span>طلباتي وسجل القيد</span>
            </a>
            <a routerLink="/courses" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              <span>المقررات والشُّعب</span>
            </a>
            <a routerLink="/workgroups" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <span>مجموعات العمل</span>
            </a>
            <a routerLink="/lab-groups" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/></svg>
              <span>غروبات العملي والمشاريع</span>
            </a>
            <a routerLink="/grades" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
              <span>العلامات والاعتراضات</span>
            </a>
            <a routerLink="/documents" routerLinkActive="current" class="nav-item" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>
              <span>الوثائق الرسمية</span>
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
            <a routerLink="/" class="brand-title">بوابة الطالب</a>
            <button type="button" class="mobile-menu-btn" [attr.aria-expanded]="mobileOpen()" aria-controls="student-mobile-drawer" (click)="mobileOpen.set(!mobileOpen())">
              {{ mobileOpen() ? 'إغلاق' : 'القائمة' }}
            </button>
          </div>

          <nav id="student-mobile-drawer" class="mobile-drawer" [class.open]="mobileOpen()" aria-label="التنقل على الجوال">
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
            <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" class="nav-item" (click)="mobileOpen.set(false)">الرئيسية</a>
            <a routerLink="/requests" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">طلباتي وسجل القيد</a>
            <a routerLink="/courses" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">المقررات والشُّعب</a>
            <a routerLink="/workgroups" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">مجموعات العمل</a>
            <a routerLink="/lab-groups" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">غروبات العملي والمشاريع</a>
            <a routerLink="/grades" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">العلامات والاعتراضات</a>
            <a routerLink="/documents" routerLinkActive="current" class="nav-item" (click)="mobileOpen.set(false)">الوثائق الرسمية</a>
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
              <span class="portal-badge"><bdi class="code-ltr" dir="ltr">ITE</bdi> · بوابة الطالب</span>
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
