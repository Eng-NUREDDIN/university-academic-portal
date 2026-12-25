import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../platform/auth.service';

@Component({
  imports: [RouterLink],
  template: `
    <div class="login-shell">
      <section class="login-main">
        <span class="page-kicker">إدارة الكلية · المصادقة المقيدة بالنطاق</span>
        <h1 style="margin:0;font-size:clamp(1.65rem,2.6vw,2.15rem);font-weight:700;">تسجيل دخول الكادر</h1>
        <p style="margin:0.4rem 0 0;color:var(--ink-secondary);max-width:30rem;">
          واجهة موحّدة للمدرّسين والموظفين المراجعين والمعتمدين ومسؤول الحوكمة وفق مبدأ فصل المهام.
        </p>

        <form class="login-form" (submit)="submit($event)" novalidate>
          <div class="field">
            <label for="username">اسم المستخدم</label>
            <input id="username" name="username" type="text" dir="ltr" required [value]="username()" (input)="username.set($any($event.target).value)" autocomplete="username" placeholder="reviewer" />
          </div>

          <div class="field">
            <label for="password">كلمة المرور</label>
            <input id="password" name="password" type="password" dir="ltr" required [value]="password()" (input)="password.set($any($event.target).value)" autocomplete="current-password" placeholder="••••••••" />
          </div>

          @if (error()) {
            <p class="error-box" role="alert">{{ error() }}</p>
          }

          <button type="submit" class="btn btn-primary" [disabled]="loading()">
            {{ loading() ? 'جاري التحقق من الصلاحيات…' : 'دخول إلى النظام الإداري' }}
          </button>

          <a routerLink="/" style="font-size:0.86rem;color:var(--ink-secondary);text-decoration:underline;text-underline-offset:3px;width:fit-content;">
            العودة إلى لوحة المتابعة
          </a>
        </form>

        <div class="demo-box">
          <h2>حسابات تجريبية اصطناعية (للتطوير المحلي فقط)</h2>
          <p>كلمة المرور الموحدة محلياً: <bdi class="code-ltr" dir="ltr">Demo&#64;2026!</bdi></p>
          <div class="demo-chips">
            <button type="button" class="chip-btn" (click)="fill('teacher')">مدرّس <span class="code-ltr">(ACT-05)</span></button>
            <button type="button" class="chip-btn" (click)="fill('reviewer')">موظف مراجع <span class="code-ltr">(ACT-06)</span></button>
            <button type="button" class="chip-btn" (click)="fill('approver')">معتمد نهائي <span class="code-ltr">(ACT-07)</span></button>
            <button type="button" class="chip-btn" (click)="fill('admin')">مسؤول حوكمة <span class="code-ltr">(ACT-08)</span></button>
          </div>
        </div>
      </section>

      <aside class="login-panel" aria-label="قواعد فصل المهام">
        <div>
          <div style="display:flex;align-items:center;gap:0.75rem;">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>
              </svg>
            </span>
            <div>
              <div style="font-weight:700;font-size:1.15rem;">إدارة الكلية</div>
              <div style="font-size:0.8rem;color:var(--ink-inverse-muted);">النظام الإداري الأكاديمي</div>
            </div>
          </div>

          <h2 style="margin:2.5rem 0 0.75rem;font-size:clamp(1.45rem,2.4vw,2rem);font-weight:700;line-height:1.35;">
            صلاحيات مقيدة بالنطاق وفصل واضح بين المراجعة والاعتماد.
          </h2>

          <ul class="panel-rules">
            <li>المدرّس (<span class="code-ltr">ACT-05</span>): مقرراته وشعبه ومجموعات العمل ورصد العلامات الأولي فقط.</li>
            <li>الموظف المراجع (<span class="code-ltr">ACT-06</span>): التدقيق الأولي وتوثيق استلام الأصول الورقية ورفع التوصية.</li>
            <li>المعتمد النهائي (<span class="code-ltr">ACT-07</span>): الاعتماد السيادي النهائي للقيد والنتائج والترفع والفرز.</li>
            <li>مسؤول الحوكمة (<span class="code-ltr">ACT-08</span>): إدارة الصلاحيات والتدقيق؛ محظور تماماً من القرار الأكاديمي.</li>
          </ul>
        </div>

        <p style="margin:2rem 0 0;font-size:0.78rem;color:var(--ink-inverse-muted);">
          جميع الإجراءات الحرجة تُوثَّق في سجل تدقيق للإضافة فقط (Append-Only).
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
