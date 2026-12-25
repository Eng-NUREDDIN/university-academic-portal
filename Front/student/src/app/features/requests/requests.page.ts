import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../platform/auth.service';

interface DocItem {
  itemId: string;
  docCode: string;
  docTitleAr: string;
  isRequired: boolean;
  requiresPhysicalOriginal: boolean;
  digitalStatus: 'NOT_UPLOADED' | 'UPLOADED' | 'ACCEPTED' | 'REJECTED_MISSING';
  originalStatus: string;
  fileName: string | null;
  fileSizeKb: number | null;
  versionNo: number;
  updatedAfterReview: boolean;
  rejectionReason: string | null;
}

interface VisibleReply {
  replyId: string;
  senderNameAr: string;
  senderRole: string;
  body: string;
  requiresStudentAction: boolean;
  createdAt: string;
}

interface StudentApplication {
  applicationId: string;
  requestId: string;
  requestNo: string;
  status: string;
  statusLabelAr: string;
  universityNo: string | null;
  approvedAt: string | null;
  isReplyOpen: boolean;
  referral: { referralNo: string; academicYear: string; admissionCategory: string; fullNameAr: string } | null;
  items: DocItem[];
  visibleReplies: VisibleReply[];
}

const DIGITAL_LABELS: Record<string, string> = {
  NOT_UPLOADED: 'لم يُرفع بعد',
  UPLOADED: 'مرفوع بانتظار المراجعة',
  ACCEPTED: 'مقبول إلكترونياً',
  REJECTED_MISSING: 'مُعاد للاستكمال',
};

const ORIGINAL_LABELS: Record<string, string> = {
  NOT_REQUIRED: 'لا يتطلب أصلاً ورقياً',
  PENDING_DELIVERY: 'بانتظار تسليم الأصل',
  RECEIVED_VERIFIED: 'تم الاستلام والمطابقة',
  RECEIVED_MISMATCHED: 'الأصل غير مطابق',
  MISSING: 'الأصل ناقص',
};

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة <bdi class="code-ltr" dir="ltr">S03</bdi> · <bdi class="code-ltr" dir="ltr">UC-02 / UC-03 / UC-14</bdi></span>
        <h1>طلباتي وسجل القيد الموحّد</h1>
        <p>رفع الوثائق المطلوبة بنداً ببند، متابعة المراجعة الأولية، توثيق تسليم الأصول الورقية، والتواصل داخل الطلب.</p>
      </div>
      @if (app(); as a) {
        <span class="pill" [class.ok]="a.status === 'APPROVED'" [class.warn]="a.status !== 'APPROVED' && a.status !== 'REJECTED'" [class.err]="a.status === 'REJECTED'">
          {{ a.statusLabelAr }}
        </span>
      }
    </div>

    @if (error()) {
      <p class="error-box" style="margin-bottom:1rem;" role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <div class="status-strip ok" role="status">{{ notice() }}</div>
    }

    @if (loading()) {
      <div class="callout" role="status">جاري تحميل بيانات طلب القيد من الخادم…</div>
    } @else if (!app()) {
      <div class="callout" role="status">
        <strong>لا يوجد طلب قيد نشط مرتبط بهذا الحساب حالياً.</strong>
        <p style="margin:0.35rem 0 0;">لتجربة مسار القيد الإلكتروني وتسليم الأصول الورقية (<bdi class="code-ltr" dir="ltr">UC-03</bdi>)، سجّل الدخول بحساب الطالب المستجد التجريبي: <bdi class="code-ltr" dir="ltr">new.student</bdi>.</p>
      </div>
    } @else {
      @let a = app()!;

      <div class="meta-strip">
        <div class="meta-item">
          <span class="meta-label">رقم الطلب الموحّد</span>
          <span class="meta-value code-ltr">{{ a.requestNo }}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">رقم الإحالة</span>
          <span class="meta-value code-ltr">{{ a.referral?.referralNo || '—' }}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">الرقم الجامعي</span>
          <span class="meta-value code-ltr">{{ a.universityNo || 'يُخصص بعد الاعتماد' }}</span>
        </div>
      </div>

      <div class="stepper" role="list" aria-label="مراحل اعتماد القيد">
        <div class="step" role="listitem">
          <span class="step-num">STAGE 01</span>
          <h3>مراجعة إلكترونية أولية</h3>
          <p>ارفع كل وثيقة في بندها المخصص. إذا وُجد نقص، أعد رفع البند المطلوب فقط مع بقاء البنود المقبولة محمية.</p>
        </div>
        <div class="step" role="listitem">
          <span class="step-num">STAGE 02</span>
          <h3>تسليم الأصول الورقية ومطابقتها</h3>
          <p>يسلّم كل طالب مستجد الأصول الورقية المطلوبة في المرحلة النهائية، ويوثّق الموظف استلامها ومطابقتها.</p>
        </div>
        <div class="step" role="listitem">
          <span class="step-num">STAGE 03</span>
          <h3>الاعتماد النهائي للقيد</h3>
          <p>يعتمد صاحب الصلاحية (<bdi class="code-ltr" dir="ltr">ACT-07</bdi>) القيد بعد اكتمال المطابقة فقط وتنتقل الصفة إلى طالب حالي.</p>
        </div>
      </div>

      <section class="ledger-section">
        <div class="section-head">
          <h2>بنود وثائق القيد</h2>
          @if (canEdit(a.status)) {
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="submitApplication()">
              {{ busy() ? 'جاري التنفيذ…' : 'إرسال الطلب للمراجعة الأولية' }}
            </button>
          }
        </div>

        <div class="ledger">
          @for (item of a.items; track item.itemId) {
            <div class="ledger-row" style="grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(0, 1fr) auto;">
              <div>
                <div class="ledger-title">{{ item.docTitleAr }}</div>
                <div class="ledger-desc">
                  <span class="code-ltr">{{ item.docCode }}</span>
                  @if (item.fileName) {
                    · <span class="code-ltr">{{ item.fileName }}</span> (v{{ item.versionNo }})
                  }
                  @if (item.rejectionReason) {
                    <div style="color:var(--err-ink);margin-top:0.25rem;"><strong>سبب الإرجاع:</strong> {{ item.rejectionReason }}</div>
                  }
                </div>
              </div>

              <div>
                <span class="pill" [class.ok]="item.digitalStatus === 'ACCEPTED'" [class.err]="item.digitalStatus === 'REJECTED_MISSING'" [class.neutral]="item.digitalStatus === 'UPLOADED' || item.digitalStatus === 'NOT_UPLOADED'">
                  {{ digitalLabel(item.digitalStatus) }}
                </span>
              </div>

              <div>
                @if (item.requiresPhysicalOriginal) {
                  <span class="pill" [class.ok]="item.originalStatus === 'RECEIVED_VERIFIED'" [class.warn]="item.originalStatus === 'PENDING_DELIVERY'" [class.err]="item.originalStatus === 'MISSING' || item.originalStatus === 'RECEIVED_MISMATCHED'">
                    أصل ورقي: {{ originalLabel(item.originalStatus) }}
                  </span>
                } @else {
                  <span class="pill neutral">رقمية فقط</span>
                }
              </div>

              <div>
                @if (canEdit(a.status) && item.digitalStatus !== 'ACCEPTED') {
                  <button type="button" class="btn btn-ghost" style="padding:0.42rem 0.85rem;font-size:0.82rem;" [disabled]="busy()" (click)="uploadSample(item)">
                    {{ item.fileName ? 'إعادة رفع' : 'رفع الوثيقة' }}
                  </button>
                } @else if (item.digitalStatus === 'ACCEPTED') {
                  <span class="pill ok">محمي</span>
                }
              </div>
            </div>
          }
        </div>
      </section>

      <section class="ledger-section">
        <div class="section-head">
          <h2>التواصل داخل الطلب (الردود الظاهرة للطالب)</h2>
          <span class="section-note">الملاحظات الداخلية معزولة كلياً عن حساب الطالب</span>
        </div>

        <div class="ledger" style="padding:1.1rem;">
          @if (a.visibleReplies.length === 0) {
            <p style="margin:0;color:var(--ink-muted);font-size:0.9rem;">لا توجد رسائل بعد داخل هذا الطلب.</p>
          } @else {
            <div style="display:flex;flex-direction:column;gap:0.75rem;">
              @for (rep of a.visibleReplies; track rep.replyId) {
                <div style="padding:0.8rem 1rem;border-radius:var(--radius-sm);background:rgba(255,255,255,0.68);border:1px solid var(--border-hairline);">
                  <div style="display:flex;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;font-size:0.8rem;color:var(--ink-muted);margin-bottom:0.25rem;">
                    <span><strong style="color:var(--ink-primary);">{{ rep.senderNameAr }}</strong> (<bdi class="code-ltr" dir="ltr">{{ rep.senderRole }}</bdi>)</span>
                    @if (rep.requiresStudentAction) {
                      <span class="pill warn">يتطلب إجراءً</span>
                    }
                  </div>
                  <p style="margin:0;font-size:0.92rem;color:var(--ink-primary);">{{ rep.body }}</p>
                </div>
              }
            </div>
          }

          @if (a.isReplyOpen) {
            <form (submit)="sendReply($event)" style="display:flex;gap:0.65rem;margin-top:1rem;flex-wrap:wrap;">
              <input
                type="text"
                [value]="replyText()"
                (input)="replyText.set($any($event.target).value)"
                placeholder="اكتب رداً أو استفساراً مرتبطاً بهذا الطلب…"
                style="flex:1;min-width:14rem;padding:0.65rem 0.85rem;background:rgba(255,255,255,0.8);border:1px solid var(--border-strong);border-radius:var(--radius-sm);"
              />
              <button type="submit" class="btn btn-primary" [disabled]="busy() || replyText().trim().length < 3">إرسال الرد</button>
            </form>
          } @else {
            <p class="callout" style="margin-top:0.85rem;">تم إغلاق الردود لأن الطلب في حالة نهائية.</p>
          }
        </div>
      </section>
    }
  `,
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly app = signal<StudentApplication | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly replyText = signal('');

  private headers(): HttpHeaders {
    const token = sessionStorage.getItem('portal_student_token');
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  digitalLabel(s: string): string { return DIGITAL_LABELS[s] ?? s; }
  originalLabel(s: string): string { return ORIGINAL_LABELS[s] ?? s; }
  canEdit(status: string): boolean { return status === 'DRAFT' || status === 'RETURNED_FOR_CORRECTION'; }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  private handleError(err: unknown): void {
    if (err instanceof HttpErrorResponse && err.error?.message) {
      this.error.set(Array.isArray(err.error.message) ? err.error.message.join(' ') : String(err.error.message));
    } else {
      this.error.set('تعذّر تنفيذ العملية. تأكد من تشغيل الخادم وMongoDB المحلي.');
    }
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await firstValueFrom(
        this.http.get<{ application: StudentApplication | null }>(`${environment.apiBaseUrl}/admissions/my-application`, {
          headers: this.headers(),
        }),
      );
      this.app.set(res.application);
    } catch (err) {
      this.handleError(err);
    } finally {
      this.loading.set(false);
    }
  }

  async uploadSample(item: DocItem): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const nextVer = item.versionNo + 1;
      const res = await firstValueFrom(
        this.http.post<{ application: StudentApplication | null }>(
          `${environment.apiBaseUrl}/admissions/my-application/items/${item.itemId}/upload`,
          { fileName: `${item.docCode.toLowerCase()}-v${nextVer}.pdf`, fileSizeKb: 280 },
          { headers: this.headers() },
        ),
      );
      this.app.set(res.application);
      this.notice.set(`تم رفع «${item.docTitleAr}» (الإصدار v${nextVer}) بنجاح.`);
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }

  async submitApplication(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<{ application: StudentApplication | null }>(
          `${environment.apiBaseUrl}/admissions/my-application/submit`,
          {},
          { headers: this.headers() },
        ),
      );
      this.app.set(res.application);
      this.notice.set('تم إرسال طلب القيد إلى المراجعة الإلكترونية الأولية بنجاح.');
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }

  async sendReply(event: Event): Promise<void> {
    event.preventDefault();
    const text = this.replyText().trim();
    if (text.length < 3) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<{ application: StudentApplication | null }>(
          `${environment.apiBaseUrl}/admissions/my-application/replies`,
          { body: text },
          { headers: this.headers() },
        ),
      );
      this.app.set(res.application);
      this.replyText.set('');
      this.notice.set('تم إرسال ردك داخل الطلب بنجاح.');
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly _auth = this.auth;
}
