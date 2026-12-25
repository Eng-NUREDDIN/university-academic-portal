import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../platform/auth.service';

@Component({
  imports: [RouterLink],
  template: `
    <section class="hero-card">
      <div class="hero-body">
        <span class="page-kicker">كلية الهندسة المعلوماتية · السبرنت <span class="kufi-date">S02</span></span>
        <h1>النظام الإداري الأكاديمي</h1>
        <p>واجهة الكادر والإدارة لمعالجة طوابير القيد وتوثيق الأصول الورقية، وتنظيم الطرح والشُّعب، واعتماد النتائج والقرارات.</p>
      </div>
      <div class="hero-side">
        @if (auth.readiness(); as r) {
          <span class="pill" [class.ok]="r.database === 'connected'" [class.err]="r.database !== 'connected'">
            <span class="status-dot" aria-hidden="true"></span>
            {{ r.database === 'connected' ? 'متصل بقاعدة البيانات' : 'غير متصل' }}
          </span>
        }
        @if (!auth.user()) {
          <a routerLink="/login" class="btn btn-primary">تسجيل دخول الكادر</a>
        } @else {
          <a routerLink="/review" class="btn btn-primary">طابور المراجعة</a>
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
        <span class="meta-label">الحوكمة الأمنية</span>
        <span class="meta-value">فصل المهام (<bdi class="code-ltr" dir="ltr">RBAC</bdi>)</span>
      </div>
    </div>

    <section class="ledger-section" aria-labelledby="mgmt-primary">
      <div class="section-head">
        <h2 id="mgmt-primary">الوحدات النشطة للمعاينة</h2>
        <span class="section-note">صلاحيات مقيدة بالنطاق المسند لكل حساب</span>
      </div>

      <div class="feature-grid">
        <a routerLink="/review" class="feature-tile">
          <div class="tile-top">
            <span class="tile-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            </span>
            <span class="pill neutral"><bdi class="code-ltr" dir="ltr">S10</bdi> · معاينة</span>
          </div>
          <h3>مراجعة الطلبات وتوثيق الأصول</h3>
          <p>التدقيق الأولي لوثائق القيد، توثيق استلام الأصول ومطابقتها، وإحالة الاعتماد النهائي لصاحب الصلاحية <bdi class="code-ltr" dir="ltr">ACT-07</bdi>.</p>
          <span class="tile-link">فتح طابور المراجعة <span aria-hidden="true">←</span></span>
        </a>

        <a routerLink="/academic" class="feature-tile">
          <div class="tile-top">
            <span class="tile-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            </span>
            <span class="pill neutral"><bdi class="code-ltr" dir="ltr">S11–S12</bdi> · معاينة</span>
          </div>
          <h3>الشؤون الأكاديمية والطرح والنتائج</h3>
          <p>إدارة الخطط والطرح والشُّعب، طلبات الاستثناء، ورصد ومراجعة ونشر العلامات والقرارات المؤرخة.</p>
          <span class="tile-link">فتح الشؤون الأكاديمية <span aria-hidden="true">←</span></span>
        </a>
      </div>
    </section>

    <section class="ledger-section" aria-labelledby="mgmt-roadmap">
      <div class="section-head">
        <h2 id="mgmt-roadmap">حزم العمل الإدارية القادمة</h2>
        <span class="section-note">وفق خطة السبرنتات المعتمدة</span>
      </div>

      <div class="ledger">
        <div class="ledger-row">
          <span class="ledger-code">S13</span>
          <span class="ledger-title">إصدار الوثائق وبراءة الذمة</span>
          <span class="ledger-desc">فصل أهلية الطالب الحالي عن الخريج وتوثيق التسليم الورقي وهوية الموظف المستلم.</span>
          <span class="pill warn">مخطط</span>
        </div>
        <div class="ledger-row">
          <span class="ledger-code">UC-20</span>
          <span class="ledger-title">التفويضات المقيدة وسجل التدقيق</span>
          <span class="ledger-desc">منح وسحب صلاحيات إدارة مجموعات العمل ضمن النطاق، ومراجعة سجل التدقيق للإضافة فقط.</span>
          <span class="pill warn">مخطط</span>
        </div>
      </div>
    </section>

    <p class="callout">
      <strong>فصل المهام:</strong> الموظف المراجع (<bdi class="code-ltr" dir="ltr">ACT-06</bdi>) يوثّق المطابقة ويرفع التوصية، والمعتمد النهائي (<bdi class="code-ltr" dir="ltr">ACT-07</bdi>) يصدر الاعتماد، بينما يُمنع مسؤول الحوكمة (<bdi class="code-ltr" dir="ltr">ACT-08</bdi>) من اتخاذ أي قرار أكاديمي.
    </p>
  `,
})
export class HomePage {
  readonly auth = inject(AuthService);
}
