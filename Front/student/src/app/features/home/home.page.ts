import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../platform/auth.service';

@Component({
  imports: [RouterLink],
  template: `
    <section class="hero-card">
      <div class="hero-body">
        <span class="page-kicker">كلية الهندسة المعلوماتية · السبرنت <span class="kufi-date">S02</span></span>
        <h1>بوابة الطالب</h1>
        <p>منصة جامعية موحّدة لمتابعة القيد الإلكتروني والأصول الورقية، والمقررات والشُّعب، والجداول، والنتائج، وطلبات الوثائق.</p>
      </div>
      <div class="hero-side">
        @if (auth.readiness(); as r) {
          <span class="pill" [class.ok]="r.database === 'connected'" [class.err]="r.database !== 'connected'">
            <span class="status-dot" aria-hidden="true"></span>
            {{ r.database === 'connected' ? 'متصل بقاعدة البيانات' : 'غير متصل' }}
          </span>
        }
        @if (!auth.user()) {
          <a routerLink="/login" class="btn btn-primary">تسجيل الدخول</a>
        } @else {
          <a routerLink="/requests" class="btn btn-primary">متابعة طلباتي</a>
        }
      </div>
    </section>

    <div class="meta-strip" role="region" aria-label="ملخص الحالة التقنية">
      <div class="meta-item">
        <span class="meta-label">العام الدراسي</span>
        <span class="meta-value kufi-date">2026–2027</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">محرك البيانات</span>
        <span class="meta-value">
          @if (auth.readiness(); as r) {
            <bdi class="code-ltr" dir="ltr">MongoDB {{ r.mongoVersion || '—' }} ({{ r.replicaSet || 'standalone' }})</bdi>
          } @else {
            جاري الفحص…
          }
        </span>
      </div>
      <div class="meta-item">
        <span class="meta-label">المرحلة الحالية</span>
        <span class="meta-value">التهيئة والمصادقة (<bdi class="code-ltr" dir="ltr">S02</bdi>)</span>
      </div>
    </div>

    <section class="ledger-section" aria-labelledby="primary-heading">
      <div class="section-head">
        <h2 id="primary-heading">الوحدات النشطة للمعاينة</h2>
        <span class="section-note">يمكنك فتح كل وحدة لاستعراض ضوابطها</span>
      </div>

      <div class="feature-grid">
        <a routerLink="/requests" class="feature-tile">
          <div class="tile-top">
            <span class="tile-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>
            </span>
            <span class="pill neutral"><bdi class="code-ltr" dir="ltr">S03</bdi> · معاينة</span>
          </div>
          <h3>طلباتي وسجل القيد الموحّد</h3>
          <p>المراجعة الإلكترونية الأولية، تسليم الأصول الورقية ومطابقتها، طلبات الوثائق والاعتراضات مع عزل الملاحظات الداخلية.</p>
          <span class="tile-link">استعراض مسار القيد <span aria-hidden="true">←</span></span>
        </a>

        <a routerLink="/courses" class="feature-tile">
          <div class="tile-top">
            <span class="tile-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            </span>
            <span class="pill neutral"><bdi class="code-ltr" dir="ltr">S04–S06</bdi> · معاينة</span>
          </div>
          <h3>المقررات والتسجيل وتبديل الشُّعب</h3>
          <p>فحص الأهلية والمتطلبات السابقة، حماية المقعد الأخير بالتزامن، والتبديل الذري دون فقدان المقعد الحالي.</p>
          <span class="tile-link">استعراض ضوابط التسجيل <span aria-hidden="true">←</span></span>
        </a>
      </div>
    </section>

    <section class="ledger-section" aria-labelledby="roadmap-heading">
      <div class="section-head">
        <h2 id="roadmap-heading">خارطة الوحدات القادمة</h2>
        <span class="section-note">وفق خطة السبرنتات المعتمدة</span>
      </div>

      <div class="ledger">
        <div class="ledger-row">
          <span class="ledger-code">UC-08 / 09</span>
          <span class="ledger-title">الجداول الدراسية والامتحانات والعلامات</span>
          <span class="ledger-desc">عرض الجداول المعتمدة، كشف التعارضات، والاطلاع على العلامات المنشورة بعد الاعتماد.</span>
          <span class="pill warn">مخطط · S06</span>
        </div>
        <div class="ledger-row">
          <span class="ledger-code">UC-10 / 12</span>
          <span class="ledger-title">الترفع واختصاص السنة الثالثة والاعتراضات</span>
          <span class="ledger-desc">قواعد المادة 99 (4 مقررات) واستثناء المرسوم 167 (8 مقررات لعام <span class="kufi-date">2025–2026</span> حصراً).</span>
          <span class="pill warn">مخطط · S07</span>
        </div>
        <div class="ledger-row">
          <span class="ledger-code">UC-15 / 17</span>
          <span class="ledger-title">مجموعات العمل والمراسلات والتعاميم</span>
          <span class="ledger-desc">عضوية المجموعات والوظائف، والتواصل مع المدرّس فقط دون أي تراسل بين الطلاب.</span>
          <span class="pill warn">مخطط · S08</span>
        </div>
      </div>
    </section>

    <p class="callout">
      <strong>ملاحظة حوكمة:</strong> لا تعرض البوابة علامات أو سياسات محلية مختلقة؛ جميع القواعد المعلّقة (<bdi class="code-ltr" dir="ltr">POL-01–POL-12</bdi>) مفصولة عن الشيفرة بانتظار تأكيد الكلية.
    </p>
  `,
})
export class HomePage {
  readonly auth = inject(AuthService);
}
