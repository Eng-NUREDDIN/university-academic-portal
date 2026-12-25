import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../platform/auth.service';

type OpsTab = 'workgroups' | 'grades' | 'documents';

interface WorkgroupItem {
  workgroupId: string;
  courseCode: string;
  sectionId: string;
  titleAr: string;
  maxMembers: number;
  memberCount: number;
  canManage: boolean;
  members: { userId: string; displayNameAr: string }[];
  joinRequests: { joinRequestId: string; studentNameAr: string; status: string }[];
}

interface StaffGrade {
  gradeId: string;
  courseCode: string;
  courseTitleAr: string;
  studentNameAr: string;
  numericScore: number;
  letterLabel: string;
  status: string;
}

interface StaffObjection {
  objectionId: string;
  requestNo: string;
  courseCode: string;
  studentNameAr: string;
  originalScore: number;
  adjustedScore: number | null;
  reasonAr: string;
  status: string;
  decisionReasonAr: string | null;
}

interface DocQueueItem {
  docRequestId: string;
  requestNo: string;
  requesterNameAr: string;
  requesterRole: string;
  docTitleAr: string;
  deliveryMode: string;
  requiredApproverRole: string;
  purposeAr: string;
  status: string;
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدات S06–S11 · UC-15 / FR-020–022 / POL-10</span>
        <h1>المجموعات والعلامات والوثائق</h1>
        <p>لوحة موحّدة لإدارة مجموعات العمل، دورة اعتماد العلامات والاعتراضات، وطلبات الوثائق الرسمية.</p>
      </div>
    </div>

    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn" [class.active]="tab() === 'workgroups'" (click)="switchTab('workgroups')">
        مجموعات العمل ({{ groups().length }})
      </button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'grades'" (click)="switchTab('grades')">
        العلامات والاعتراضات ({{ grades().length }} / {{ objections().length }})
      </button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'documents'" (click)="switchTab('documents')">
        طلبات الوثائق ({{ docQueue().length }})
      </button>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (tab() === 'workgroups') {
      <section class="panel-glass">
        @for (g of groups(); track g.workgroupId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ g.courseCode }}</span>
              <strong>{{ g.titleAr }}</strong>
              <span class="muted"> · {{ g.memberCount }}/{{ g.maxMembers }} أعضاء</span>
              <div class="sub-tags">
                @for (m of g.members; track m.userId) {
                  <span class="chip">{{ m.displayNameAr }}</span>
                }
              </div>
              @for (jr of g.joinRequests; track jr.joinRequestId) {
                @if (jr.status === 'PENDING') {
                  <div class="pending-req">
                    <span>طلب انضمام: <strong>{{ jr.studentNameAr }}</strong></span>
                    <button type="button" class="btn-primary" [disabled]="busy() || !g.canManage" (click)="decideJoin(jr.joinRequestId, 'APPROVED')">قبول</button>
                    <button type="button" class="btn-outline" [disabled]="busy() || !g.canManage" (click)="decideJoin(jr.joinRequestId, 'REJECTED')">رفض</button>
                  </div>
                }
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد مجموعات عمل حالياً.</p>
        }
      </section>
    } @else if (tab() === 'grades') {
      <section class="panel-glass">
        <h2>سجل العلامات (مسودة → مراجعة → نشر)</h2>
        @for (g of grades(); track g.gradeId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ g.courseCode }}</span>
              <strong>{{ g.studentNameAr }}</strong>
              <span class="muted"> · {{ g.numericScore }}/100 ({{ g.letterLabel }})</span>
            </div>
            <div class="row-side">
              <span class="pill" [class.ok]="g.status === 'PUBLISHED'" [class.warn]="g.status === 'REVIEWED'" [class.neutral]="g.status === 'DRAFT'">
                {{ g.status }}
              </span>
              @if (g.status === 'DRAFT') {
                <button type="button" class="btn-outline" [disabled]="busy()" (click)="reviewGrade(g.gradeId)">مراجعة (ACT-06)</button>
              }
              @if (g.status === 'REVIEWED') {
                <button type="button" class="btn-primary" [disabled]="busy() || auth.user()?.role !== 'ACT-07'" (click)="publishGrade(g.gradeId)">نشر (ACT-07)</button>
              }
            </div>
          </div>
        }
      </section>

      <section class="panel-glass">
        <h2>الاعتراضات (التظلمات)</h2>
        @for (o of objections(); track o.objectionId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ o.requestNo }}</span>
              <strong>{{ o.courseCode }} — {{ o.studentNameAr }}</strong>
              <p class="muted" style="margin:4px 0 0;">الأصلية: {{ o.originalScore }} · السبب: {{ o.reasonAr }}</p>
            </div>
            <div class="row-side">
              <span class="pill neutral">{{ o.status }}</span>
              @if (o.status === 'SUBMITTED' && auth.user()?.role === 'ACT-07') {
                <button type="button" class="btn-primary" [disabled]="busy()" (click)="decideObjection(o.objectionId, 'REJECTED')">رفض مبرر</button>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد اعتراضات مسجّلة.</p>
        }
      </section>
    } @else {
      <section class="panel-glass">
        <h2>طلبات الوثائق الرسمية</h2>
        @for (d of docQueue(); track d.docRequestId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ d.requestNo }}</span>
              <strong>{{ d.docTitleAr }}</strong>
              <p class="muted" style="margin:4px 0 0;">
                {{ d.requesterNameAr }} (<span class="code-ltr">{{ d.requesterRole }}</span>) ·
                {{ d.deliveryMode === 'DIGITAL' ? 'رقمي' : 'ورقي مختوم' }} ·
                يتطلب: <span class="code-ltr">{{ d.requiredApproverRole }}</span>
              </p>
            </div>
            <div class="row-side">
              <span class="pill neutral">{{ d.status }}</span>
              @if (d.status === 'SUBMITTED') {
                <button type="button" class="btn-primary" [disabled]="busy()" (click)="processDoc(d.docRequestId, 'APPROVE')">اعتماد</button>
                <button type="button" class="btn-outline" [disabled]="busy()" (click)="processDoc(d.docRequestId, 'REJECT')">رفض</button>
              }
              @if (d.status === 'APPROVED_DIGITAL' || d.status === 'AWAITING_PICKUP') {
                <button type="button" class="btn-primary" [disabled]="busy()" (click)="processDoc(d.docRequestId, 'DELIVER')">توثيق التسليم</button>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد طلبات وثائق حالياً.</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
      .tab-btn { font-family: inherit; padding: 8px 14px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.18); background: rgba(255,255,255,0.5); color: #143326; font-weight: 600; cursor: pointer; }
      .tab-btn.active { background: #143326; color: #f2ece1; border-color: transparent; }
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
        margin-bottom: 14px;
      }
      h2 { margin: 0 0 12px; font-size: 1.05rem; }
      .row-card { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.45); border: 1px solid rgba(20,51,38,0.1); margin-bottom: 8px; }
      .row-side, .pending-req, .sub-tags { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 6px; }
      .badge-code { padding: 2px 8px; border-radius: 8px; background: rgba(20,51,38,0.12); color: #143326; font-size: 0.8rem; margin-inline-end: 8px; }
      .chip { padding: 2px 8px; border-radius: 999px; background: rgba(20,51,38,0.09); font-size: 0.82rem; }
      .muted { opacity: 0.75; font-size: 0.85rem; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
      button:disabled { opacity: 0.45; cursor: not-allowed; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);

  readonly tab = signal<OpsTab>('workgroups');
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly isErr = signal(false);
  readonly groups = signal<WorkgroupItem[]>([]);
  readonly grades = signal<StaffGrade[]>([]);
  readonly objections = signal<StaffObjection[]>([]);
  readonly docQueue = signal<DocQueueItem[]>([]);

  private headers(): HttpHeaders {
    let token: string | null = null;
    try { token = sessionStorage.getItem('portal_management_token'); } catch { token = null; }
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  async ngOnInit(): Promise<void> {
    await this.loadAll();
  }

  async switchTab(next: OpsTab): Promise<void> {
    this.tab.set(next);
    this.feedback.set('');
    await this.loadAll();
  }

  async loadAll(): Promise<void> {
    try {
      const [wg, gr, dq] = await Promise.allSettled([
        firstValueFrom(this.http.get<{ groups: WorkgroupItem[] }>(`${environment.apiBaseUrl}/workgroups`, { headers: this.headers() })),
        firstValueFrom(this.http.get<{ grades: StaffGrade[]; objections: StaffObjection[] }>(`${environment.apiBaseUrl}/grades/manage`, { headers: this.headers() })),
        firstValueFrom(this.http.get<{ requests: DocQueueItem[] }>(`${environment.apiBaseUrl}/documents/manage/queue`, { headers: this.headers() })),
      ]);
      if (wg.status === 'fulfilled') this.groups.set(wg.value.groups);
      if (gr.status === 'fulfilled') {
        this.grades.set(gr.value.grades);
        this.objections.set(gr.value.objections);
      }
      if (dq.status === 'fulfilled') this.docQueue.set(dq.value.requests);
    } catch {
      // handled per tab
    }
  }

  async decideJoin(joinRequestId: string, decision: 'APPROVED' | 'REJECTED'): Promise<void> {
    this.busy.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ groups: WorkgroupItem[] }>(
          `${environment.apiBaseUrl}/workgroups/join-requests/${joinRequestId}/decide`,
          { decision },
          { headers: this.headers() },
        ),
      );
      this.groups.set(res.groups);
      this.ok('تم تحديث قرار طلب الانضمام.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async reviewGrade(gradeId: string): Promise<void> {
    this.busy.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ grades: StaffGrade[]; objections: StaffObjection[] }>(
          `${environment.apiBaseUrl}/grades/manage/${gradeId}/review`,
          {},
          { headers: this.headers() },
        ),
      );
      this.grades.set(res.grades);
      this.ok('تمت مراجعة العلامة وأصبحت جاهزة لاعتماد ACT-07.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async publishGrade(gradeId: string): Promise<void> {
    this.busy.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ grades: StaffGrade[]; objections: StaffObjection[] }>(
          `${environment.apiBaseUrl}/grades/manage/${gradeId}/publish`,
          {},
          { headers: this.headers() },
        ),
      );
      this.grades.set(res.grades);
      this.ok('تم اعتماد ونشر العلامة للطالب بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async decideObjection(objectionId: string, decision: 'REJECTED'): Promise<void> {
    this.busy.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ grades: StaffGrade[]; objections: StaffObjection[] }>(
          `${environment.apiBaseUrl}/grades/manage/objections/${objectionId}/decide`,
          { decision, decisionReasonAr: 'بعد التدقيق تبيّن صحة الرصد الأصلي.' },
          { headers: this.headers() },
        ),
      );
      this.grades.set(res.grades);
      this.objections.set(res.objections);
      this.ok('تم تسجيل القرار في الاعتراض بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async processDoc(docRequestId: string, action: 'APPROVE' | 'DELIVER' | 'REJECT'): Promise<void> {
    this.busy.set(true);
    try {
      const body =
        action === 'REJECT'
          ? { action, reasonAr: 'يرجى استكمال البيانات المطلوبة.' }
          : action === 'DELIVER'
            ? { action, pickupReceiptNo: 'RCP-DOC-2026' }
            : { action };
      const res = await firstValueFrom(
        this.http.post<{ requests: DocQueueItem[] }>(
          `${environment.apiBaseUrl}/documents/manage/${docRequestId}/process`,
          body,
          { headers: this.headers() },
        ),
      );
      this.docQueue.set(res.requests);
      this.ok('تم تحديث حالة طلب الوثيقة بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  private ok(msg: string): void {
    this.isErr.set(false);
    this.feedback.set(msg);
  }

  private fail(err: unknown): void {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : 'تعذّر تنفيذ الإجراء.');
  }
}
