import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../platform/auth.service';

@Component({
  imports: [RouterLink],
  template: `
    <div class="login-shell">
      <section class="login-main">
        <span class="page-kicker">بوابة الطالب · المصادقة</span>
        <h1 style="margin:0;font-size:clamp(1.65rem,2.6vw,2.15rem);font-weight:700;">تسجيل الدخول</h1>
        <p style="margin:0.4rem 0 0;color:var(--ink-secondary);max-width:30rem;">
          أدخل بيانات حسابك للوصول إلى ملفك الأكاديمي وطلبات القيد والمقررات.
        </p>

        <form class="login-form" (submit)="submit($event)" novalidate>
          <div class="field">
            <label for="username">اسم المستخدم</label>
            <input id="username" name="username" type="text" dir="ltr" required [value]="username()" (input)="username.set($any($event.target).value)" autocomplete="username" placeholder="student" />
          </div>

          <div class="field">
            <label for="password">كلمة المرور</label>
            <input id="password" name="password" type="password" dir="ltr" required [value]="password()" (input)="password.set($any($event.target).value)" autocomplete="current-password" placeholder="••••••••" />
          </div>

          @if (error()) {
            <p class="error-box" role="alert">{{ error() }}</p>
          }

          <button type="submit" class="btn btn-primary" [disabled]="loading()">
            {{ loading() ? 'جاري التحقق من الجلسة…' : 'دخول إلى بوابة الطالب' }}
          </button>

          <a routerLink="/" style="font-size:0.86rem;color:var(--ink-secondary);text-decoration:underline;text-underline-offset:3px;width:fit-content;">
            العودة إلى الصفحة الرئيسية
          </a>
        </form>

        <div class="demo-box">
          <h2>حسابات تجريبية اصطناعية (للتطوير المحلي فقط)</h2>
          <p>كلمة المرور الموحدة محلياً: <bdi class="code-ltr" dir="ltr">Demo&#64;2026!</bdi></p>
          <div class="demo-chips">
            <button type="button" class="chip-btn" (click)="fill('new.student')">طالب مستجد <span class="code-ltr">(ACT-02)</span></button>
            <button type="button" class="chip-btn" (click)="fill('student')">طالب حالي <span class="code-ltr">(ACT-03)</span></button>
            <button type="button" class="chip-btn" (click)="fill('graduate')">خريج <span class="code-ltr">(ACT-04)</span></button>
          </div>
        </div>
      </section>

      <aside class="login-panel" aria-label="هوية بوابة الطالب">
        <div>
          <div style="display:flex;align-items:center;gap:0.75rem;">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </span>
            <div>
              <div style="font-weight:700;font-size:1.15rem;">بوابة الطالب</div>
              <div style="font-size:0.8rem;color:var(--ink-inverse-muted);">النظام الجامعي المتكامل</div>
            </div>
          </div>

          <h2 style="margin:2.5rem 0 0.75rem;font-size:clamp(1.45rem,2.4vw,2rem);font-weight:700;line-height:1.35;">
            مساحة واحدة للطالب منذ إحالة القبول وحتى التخرج.
          </h2>
          <p style="margin:0;color:var(--ink-inverse-muted);max-width:34rem;font-size:0.95rem;">
            صُممت البوابة وفق مبدأ عزل الصلاحيات؛ فلا يطّلع الطالب إلا على سجلاته وطلباته الخاصة.
          </p>

          <ul class="panel-rules">
            <li>الطالب المستجد (<span class="code-ltr">ACT-02</span>): رفع وثائق القيد ثم تسليم الأصول الورقية في المرحلة النهائية.</li>
            <li>الطالب الحالي (<span class="code-ltr">ACT-03</span>): تسجيل المقررات، التبديل الذري للشعب، النتائج، والاعتراضات.</li>
            <li>الخريج (<span class="code-ltr">ACT-04</span>): عرض السجل النهائي المعتمد وطلب وثائق التخرج فقط.</li>
          </ul>
        </div>

        <p style="margin:2rem 0 0;font-size:0.78rem;color:var(--ink-inverse-muted);">
          البوابة محمية بعزل الجلسات — لا يُسمح بدخول حسابات الإدارة والكادر هنا.
        </p>
        <div class="login-watermark" aria-hidden="true">ITE</div>
      </aside>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly username = signal('');
  readonly password = signal('');
  readonly error = signal('');
  readonly loading = signal(false);

  fill(user: string): void {
    this.username.set(user);
    this.password.set('Demo@2026!');
    this.error.set('');
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.username().trim() || !this.password()) {
      this.error.set('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }
    this.error.set('');
    this.loading.set(true);
    try {
      await this.auth.login(this.username(), this.password());
      await this.router.navigateByUrl('/');
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.error?.message) {
        this.error.set(Array.isArray(err.error.message) ? err.error.message.join(' ') : String(err.error.message));
      } else {
        this.error.set('تعذّر الاتصال بالخادم. تأكد من تشغيل NestJS وMongoDB 9.0.9 المحلي.');
      }
    } finally {
      this.loading.set(false);
    }
  }
}
