import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface GradeItem {
  gradeId: string;
  termId: string;
  courseCode: string;
  courseTitleAr: string;
  numericScore: number;
  letterLabel: string;
  status: string;
}

interface ObjectionItem {
  objectionId: string;
  requestNo: string;
  courseCode: string;
  courseTitleAr: string;
  originalScore: number;
  adjustedScore: number | null;
  reasonAr: string;
  status: string;
  decisionReasonAr: string | null;
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة S08–S09 · FR-020 / FR-021 / FR-022</span>
        <h1>العلامات المنشورة والاعتراضات</h1>
        <p>تظهر العلامات المعتمدة والمنشورة رسمياً من المعتمد النهائي (<span class="code-ltr">ACT-07</span>) فقط. لا تظهر أي مسودات.</p>
      </div>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (loading()) {
      <div class="panel-glass">جارٍ تحميل السجل الأكاديمي المنشور…</div>
    } @else {
      <section class="panel-glass">
        <h2>العلامات المنشورة رسمياً</h2>
        @for (g of grades(); track g.gradeId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ g.courseCode }}</span>
              <strong>{{ g.courseTitleAr }}</strong>
              <span class="muted"> · الفصل <span class="code-ltr">{{ g.termId }}</span></span>
            </div>
            <div class="row-side">
              <span class="pill ok">{{ g.numericScore }} / 100 ({{ g.letterLabel }})</span>
              <button type="button" class="btn-outline" (click)="selectedGradeId.set(g.gradeId)">اعتراض</button>
            </div>
          </div>

          @if (selectedGradeId() === g.gradeId) {
            <form class="obj-form" (submit)="submitObjection($event, g.gradeId)">
              <input
                type="text"
                [value]="reason()"
                (input)="reason.set($any($event.target).value)"
                placeholder="اكتب سبب الاعتراض بوضوح (5 أحرف على الأقل)…"
              />
              <button type="submit" class="btn-primary" [disabled]="busy()">إرسال الاعتراض</button>
            </form>
          }
        } @empty {
          <p class="muted">لا توجد علامات منشورة حتى الآن.</p>
        }
      </section>

      <section class="panel-glass">
        <h2>سجل الاعتراضات (التظلمات)</h2>
        @for (o of objections(); track o.objectionId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ o.requestNo }}</span>
              <strong>{{ o.courseCode }} — {{ o.courseTitleAr }}</strong>
              <p class="muted" style="margin:4px 0 0;">السبب: {{ o.reasonAr }}</p>
              @if (o.decisionReasonAr) {
                <p class="decision-note">قرار الكلية: {{ o.decisionReasonAr }}</p>
              }
            </div>
            <div class="row-side">
              <span class="pill neutral">الأصلية: {{ o.originalScore }}</span>
              @if (o.adjustedScore !== null) {
                <span class="pill ok">المعدّلة: {{ o.adjustedScore }}</span>
              }
              <span class="pill" [class.ok]="o.status === 'UPHELD_ADJUSTED'" [class.warn]="o.status === 'SUBMITTED'" [class.err]="o.status === 'REJECTED'">
                {{ statusLabel(o.status) }}
              </span>
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد اعتراضات مسجّلة.</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .banner { margin-bottom: 14px; padding: 11px 14px; border-radius: 12px; font-size: 0.9rem; }
      .banner-ok { background: rgba(20, 51, 38, 0.14); color: #143326; }
      .banner-err { background: rgba(160, 42, 42, 0.12); color: #7f1d1d; }
      .panel-glass {
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(20, 51, 38, 0.14);
        border-radius: 16px;
        padding: 16px 18px;
        margin-bottom: 16px;
      }
      h2 { margin: 0 0 12px; font-size: 1.05rem; }
      .row-card {
        display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
        padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.45);
        border: 1px solid rgba(20, 51, 38, 0.1); margin-bottom: 8px;
      }
      .row-side { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
      .badge-code { padding: 2px 8px; border-radius: 8px; background: rgba(20, 51, 38, 0.12); color: #143326; font-size: 0.8rem; margin-inline-end: 8px; }
      .muted { opacity: 0.75; font-size: 0.85rem; }
      .decision-note { margin: 4px 0 0; font-size: 0.86rem; color: #143326; font-weight: 500; }
      .obj-form { display: flex; gap: 8px; margin: 4px 0 12px; flex-wrap: wrap; }
      .obj-form input { flex: 1; min-width: 220px; padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.8); font-family: inherit; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 5px 12px; font-weight: 600; cursor: pointer; }
      .pill.err { background: rgba(160, 42, 42, 0.14); color: #7f1d1d; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly isErr = signal(false);
  readonly grades = signal<GradeItem[]>([]);
  readonly objections = signal<ObjectionItem[]>([]);
  readonly selectedGradeId = signal('');
  readonly reason = signal('');

  private headers(): HttpHeaders {
    let token: string | null = null;
    try { token = sessionStorage.getItem('portal_student_token'); } catch { token = null; }
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  statusLabel(status: string): string {
    if (status === 'SUBMITTED') return 'قيد المراجعة';
    if (status === 'UPHELD_ADJUSTED') return 'تم التعديل';
    if (status === 'REJECTED') return 'مرفوض';
    return status;
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<{ grades: GradeItem[]; objections: ObjectionItem[] }>(`${environment.apiBaseUrl}/grades/my-grades`, {
          headers: this.headers(),
        }),
      );
      this.grades.set(res.grades);
      this.objections.set(res.objections);
    } catch (err) {
      this.showErr(err, 'تعذّر تحميل العلامات المنشورة.');
    } finally {
      this.loading.set(false);
    }
  }

  async submitObjection(event: Event, gradeId: string): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<{ grades: GradeItem[]; objections: ObjectionItem[]; requestNo: string }>(
          `${environment.apiBaseUrl}/grades/objections`,
          { gradeId, reasonAr: this.reason() },
          { headers: this.headers() },
        ),
      );
      this.grades.set(res.grades);
      this.objections.set(res.objections);
      this.selectedGradeId.set('');
      this.reason.set('');
      this.isErr.set(false);
      this.feedback.set(`تم تسجيل الاعتراض برقم ${res.requestNo} بنجاح.`);
    } catch (err) {
      this.showErr(err, 'تعذّر إرسال الاعتراض.');
    } finally {
      this.busy.set(false);
    }
  }

  private showErr(err: unknown, fallback: string): void {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : fallback);
  }
}
