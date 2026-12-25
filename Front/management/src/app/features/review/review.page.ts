import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../platform/auth.service';

type QueueFilter = 'all' | 'review' | 'originals' | 'approve' | 'approved';

interface QueueRow {
  applicationId: string;
  requestNo: string;
  applicantNameAr: string;
  status: string;
  statusLabelAr: string;
  universityNo: string | null;
  originalsRequired: number;
  originalsVerified: number;
}

interface DocItem {
  itemId: string;
  docCode: string;
  docTitleAr: string;
  requiresPhysicalOriginal: boolean;
  digitalStatus: string;
  originalStatus: string;
  fileName: string | null;
  versionNo: number;
  rejectionReason: string | null;
}

interface Dossier {
  applicationId: string;
  requestNo: string;
  applicantNameAr: string;
  status: string;
  statusLabelAr: string;
  universityNo: string | null;
  approvedByNameAr: string | null;
  items: DocItem[];
  visibleReplies: { replyId: string; senderNameAr: string; senderRole: string; body: string; createdAt: string }[];
  internalNotes: { noteId: string; authorNameAr: string; authorRole: string; body: string; createdAt: string }[];
  auditLogs: { auditId: string; actorRole: string | null; action: string; outcome: string; details: string; createdAt: string }[];
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة <bdi class="code-ltr" dir="ltr">S10</bdi> · <bdi class="code-ltr" dir="ltr">UC-03 / UC-14</bdi></span>
        <h1>مراجعة الطلبات وتوثيق الأصول</h1>
        <p>طابور القيد الفعلي المرتبط بقاعدة البيانات مع فصل المراجعة الأولية عن مطابقة الأصول وعن الاعتماد النهائي (<bdi class="code-ltr" dir="ltr">FR-008</bdi>).</p>
      </div>
      @if (auth.user(); as u) {
        <span class="pill neutral">{{ u.roleLabelAr }} · <bdi class="code-ltr" dir="ltr">{{ u.role }}</bdi></span>
      }
    </div>

    @if (error()) {
      <p class="error-box" style="margin-bottom:1rem;" role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <div class="status-strip ok" role="status">{{ notice() }}</div>
    }

    <div class="filter-tabs" role="group" aria-label="تصفية طابور القيد">
      <button type="button" class="tab-btn" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">الكل</button>
      <button type="button" class="tab-btn" [attr.aria-pressed]="filter() === 'review'" (click)="filter.set('review')">للمراجعة الأولية</button>
      <button type="button" class="tab-btn" [attr.aria-pressed]="filter() === 'originals'" (click)="filter.set('originals')">بانتظار الأصول</button>
      <button type="button" class="tab-btn" [attr.aria-pressed]="filter() === 'approve'" (click)="filter.set('approve')">بانتظار الاعتماد</button>
      <button type="button" class="tab-btn" [attr.aria-pressed]="filter() === 'approved'" (click)="filter.set('approved')">معتمد</button>
    </div>

    @if (loading()) {
      <div class="callout" role="status">جاري تحميل طابور الطلبات…</div>
    } @else {
      <div class="ledger" style="margin-bottom:1.5rem;">
        @if (filteredQueue().length === 0) {
          <div class="ledger-row" style="grid-template-columns:1fr;">لا توجد طلبات ضمن هذا التصنيف حالياً.</div>
        } @else {
          @for (row of filteredQueue(); track row.applicationId) {
            <button
              type="button"
              class="ledger-row"
              style="width:100%;border-inline:0;background:transparent;text-align:start;cursor:pointer;"
              (click)="selectApplication(row.applicationId)"
            >
              <span class="ledger-code">{{ row.requestNo }}</span>
              <span class="ledger-title">{{ row.applicantNameAr }}</span>
              <span class="ledger-desc">الأصول المطابقة: {{ row.originalsVerified }} / {{ row.originalsRequired }}</span>
              <span class="pill" [class.ok]="row.status === 'APPROVED'" [class.warn]="row.status !== 'APPROVED'">{{ row.statusLabelAr }}</span>
            </button>
          }
        }
      </div>

      @if (dossier(); as d) {
        <section class="hero-card" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
            <div>
              <span class="page-kicker"><bdi class="code-ltr" dir="ltr">{{ d.requestNo }}</bdi> · ملف الطالب</span>
              <h2 style="margin:0;font-family:var(--font-display);font-size:1.45rem;">{{ d.applicantNameAr }}</h2>
              <p style="margin:0.2rem 0 0;font-size:0.88rem;">الحالة: <strong>{{ d.statusLabelAr }}</strong>
                @if (d.universityNo) { · الرقم الجامعي: <bdi class="code-ltr" dir="ltr">{{ d.universityNo }}</bdi> }
              </p>
            </div>

            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
              @if (d.status !== 'APPROVED') {
                <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="approveDossier(d.applicationId)">
                  اعتماد القيد النهائي (<bdi class="code-ltr" dir="ltr">ACT-07</bdi>)
                </button>
              }
            </div>
          </div>

          <div class="ledger" style="margin-top:0.5rem;">
            @for (item of d.items; track item.itemId) {
              <div class="ledger-row" style="grid-template-columns: minmax(0, 1.3fr) auto auto;">
                <div>
                  <div class="ledger-title">{{ item.docTitleAr }}</div>
                  <div class="ledger-desc">
                    <span class="code-ltr">{{ item.docCode }}</span> · رقمي: <strong>{{ item.digitalStatus }}</strong>
                    @if (item.requiresPhysicalOriginal) { · أصل: <strong>{{ item.originalStatus }}</strong> }
                    @if (item.fileName) { · <span class="code-ltr">{{ item.fileName }}</span> }
                  </div>
                </div>

                @if (isReviewer() && ['SUBMITTED', 'UNDER_DIGITAL_REVIEW', 'RETURNED_FOR_CORRECTION'].includes(d.status)) {
                  <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                    <button type="button" class="tab-btn" [disabled]="busy()" (click)="reviewItem(d.applicationId, item.itemId, 'ACCEPTED')">قبول إلكتروني</button>
                    <button type="button" class="tab-btn" [disabled]="busy()" (click)="reviewItem(d.applicationId, item.itemId, 'REJECTED_MISSING')">إرجاع بنقص</button>
                  </div>
                }

                @if (isReviewer() && item.requiresPhysicalOriginal && ['AWAITING_ORIGINALS', 'ORIGINALS_VERIFIED_PENDING_APPROVAL'].includes(d.status)) {
                  <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                    <button type="button" class="btn btn-primary" style="padding:0.4rem 0.75rem;font-size:0.8rem;" [disabled]="busy()" (click)="verifyOriginal(d.applicationId, item.itemId)">
                      توثيق مطابقة الأصل
                    </button>
                  </div>
                }
              </div>
            }
          </div>

          @if (isReviewer() && ['SUBMITTED', 'UNDER_DIGITAL_REVIEW', 'RETURNED_FOR_CORRECTION'].includes(d.status)) {
            <input
              type="text"
              [value]="rejectReason()"
              (input)="rejectReason.set($any($event.target).value)"
              placeholder="سبب الإرجاع (مطلوب عند الضغط على «إرجاع بنقص» — FR-006)…"
              style="padding:0.6rem 0.85rem;background:rgba(255,255,255,0.8);border:1px solid var(--border-strong);border-radius:var(--radius-sm);"
            />
          }

          @if (isReviewer() && ['AWAITING_ORIGINALS', 'ORIGINALS_VERIFIED_PENDING_APPROVAL'].includes(d.status)) {
            <input
              type="text"
              [value]="receiptNo()"
              (input)="receiptNo.set($any($event.target).value)"
              placeholder="رقم وصل استلام الأصول الورقية (مثال: RCP-2026-101)…"
              style="padding:0.6rem 0.85rem;background:rgba(255,255,255,0.8);border:1px solid var(--border-strong);border-radius:var(--radius-sm);"
            />
          }

          <!-- Separate Visible Replies vs Isolated Internal Notes -->
          <div class="filter-tabs" role="tablist" style="margin-top:0.75rem;">
            <button type="button" class="tab-btn" [attr.aria-pressed]="commTab() === 'visible'" (click)="commTab.set('visible')">
              الردود الظاهرة للطالب ({{ d.visibleReplies.length }})
            </button>
            <button type="button" class="tab-btn" [attr.aria-pressed]="commTab() === 'internal'" (click)="commTab.set('internal')">
              الملاحظات الداخلية المعزولة ({{ d.internalNotes.length }})
            </button>
            <button type="button" class="tab-btn" [attr.aria-pressed]="commTab() === 'audit'" (click)="commTab.set('audit')">
              سجل التدقيق ({{ d.auditLogs.length }})
            </button>
          </div>

          @if (commTab() === 'visible') {
            <div style="display:flex;flex-direction:column;gap:0.55rem;">
              @for (r of d.visibleReplies; track r.replyId) {
                <div style="padding:0.7rem 0.9rem;border-radius:var(--radius-sm);background:rgba(255,255,255,0.7);border:1px solid var(--border-hairline);">
                  <strong style="font-size:0.82rem;">{{ r.senderNameAr }}</strong> <span class="code-ltr">({{ r.senderRole }})</span>
                  <p style="margin:0.2rem 0 0;font-size:0.88rem;">{{ r.body }}</p>
                </div>
              }
              <form (submit)="sendComm($event, 'visible')" style="display:flex;gap:0.6rem;margin-top:0.35rem;">
                <input type="text" [value]="noteText()" (input)="noteText.set($any($event.target).value)" placeholder="رد ظاهر للطالب…" style="flex:1;padding:0.6rem 0.85rem;background:rgba(255,255,255,0.8);border:1px solid var(--border-strong);border-radius:var(--radius-sm);" />
                <button type="submit" class="btn btn-primary" [disabled]="busy()">إرسال للطالب</button>
              </form>
            </div>
          } @else if (commTab() === 'internal') {
            <div style="display:flex;flex-direction:column;gap:0.55rem;">
              @for (n of d.internalNotes; track n.noteId) {
                <div style="padding:0.7rem 0.9rem;border-radius:var(--radius-sm);background:var(--warn-bg);border:1px solid var(--warn-bd);">
                  <strong style="font-size:0.82rem;">{{ n.authorNameAr }}</strong> <span class="code-ltr">({{ n.authorRole }})</span>
                  <p style="margin:0.2rem 0 0;font-size:0.88rem;">{{ n.body }}</p>
                </div>
              }
              <form (submit)="sendComm($event, 'internal')" style="display:flex;gap:0.6rem;margin-top:0.35rem;">
                <input type="text" [value]="noteText()" (input)="noteText.set($any($event.target).value)" placeholder="ملاحظة داخلية معزولة (لا يراها الطالب مطلقاً)…" style="flex:1;padding:0.6rem 0.85rem;background:rgba(255,255,255,0.8);border:1px solid var(--border-strong);border-radius:var(--radius-sm);" />
                <button type="submit" class="btn btn-primary" [disabled]="busy()">حفظ ملاحظة داخلية</button>
              </form>
            </div>
          } @else {
            <div style="display:flex;flex-direction:column;gap:0.45rem;">
              @for (a of d.auditLogs; track a.auditId) {
                <div style="padding:0.55rem 0.85rem;border-radius:var(--radius-sm);background:rgba(255,255,255,0.65);border:1px solid var(--border-hairline);font-size:0.82rem;display:flex;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
                  <span><bdi class="code-ltr" dir="ltr">{{ a.action }}</bdi> — {{ a.details }}</span>
                  <span class="pill" [class.ok]="a.outcome === 'ALLOWED'" [class.err]="a.outcome === 'DENIED'">{{ a.outcome }}</span>
                </div>
              }
            </div>
          }
        </section>
      }
    }
  `,
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);

  readonly filter = signal<QueueFilter>('all');
  readonly commTab = signal<'visible' | 'internal' | 'audit'>('visible');
  readonly queue = signal<QueueRow[]>([]);
  readonly dossier = signal<Dossier | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly rejectReason = signal('');
  readonly receiptNo = signal('RCP-2026-101');
  readonly noteText = signal('');

  private headers(): HttpHeaders {
    const token = sessionStorage.getItem('portal_management_token');
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  isReviewer(): boolean {
    return this.auth.user()?.role === 'ACT-06';
  }

  filteredQueue(): QueueRow[] {
    const f = this.filter();
    return this.queue().filter(row => {
      if (f === 'all') return true;
      if (f === 'review') return ['DRAFT', 'SUBMITTED', 'UNDER_DIGITAL_REVIEW', 'RETURNED_FOR_CORRECTION'].includes(row.status);
      if (f === 'originals') return row.status === 'AWAITING_ORIGINALS';
      if (f === 'approve') return row.status === 'ORIGINALS_VERIFIED_PENDING_APPROVAL';
      return row.status === 'APPROVED';
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadQueue();
  }

  private handleError(err: unknown): void {
    if (err instanceof HttpErrorResponse && err.error?.message) {
      this.error.set(Array.isArray(err.error.message) ? err.error.message.join(' ') : String(err.error.message));
    } else {
      this.error.set('تعذّر تنفيذ العملية على الخادم.');
    }
  }

  async loadQueue(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await firstValueFrom(
        this.http.get<{ items: QueueRow[] }>(`${environment.apiBaseUrl}/admissions/queue`, { headers: this.headers() }),
      );
      this.queue.set(res.items);
      if (res.items.length > 0 && !this.dossier()) {
        await this.selectApplication(res.items[0].applicationId);
      }
    } catch (err) {
      this.handleError(err);
    } finally {
      this.loading.set(false);
    }
  }

  async selectApplication(id: string): Promise<void> {
    this.error.set('');
    try {
      const d = await firstValueFrom(
        this.http.get<Dossier>(`${environment.apiBaseUrl}/admissions/queue/${id}`, { headers: this.headers() }),
      );
      this.dossier.set(d);
    } catch (err) {
      this.handleError(err);
    }
  }

  async reviewItem(appId: string, itemId: string, decision: 'ACCEPTED' | 'REJECTED_MISSING'): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const d = await firstValueFrom(
        this.http.post<Dossier>(
          `${environment.apiBaseUrl}/admissions/queue/${appId}/digital-review`,
          { itemId, decision, reason: this.rejectReason() },
          { headers: this.headers() },
        ),
      );
      this.dossier.set(d);
      this.rejectReason.set('');
      this.notice.set(decision === 'ACCEPTED' ? 'تم قبول البند إلكترونياً.' : 'تم إرجاع البند لاستكمال النواقص.');
      await this.loadQueue();
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }

  async verifyOriginal(appId: string, itemId: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const d = await firstValueFrom(
        this.http.post<Dossier>(
          `${environment.apiBaseUrl}/admissions/queue/${appId}/verify-original`,
          { itemId, status: 'RECEIVED_VERIFIED', receiptNo: this.receiptNo() },
          { headers: this.headers() },
        ),
      );
      this.dossier.set(d);
      this.notice.set('تم توثيق استلام الأصل الورقي ومطابقته.');
      await this.loadQueue();
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }

  async approveDossier(appId: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const d = await firstValueFrom(
        this.http.post<Dossier>(`${environment.apiBaseUrl}/admissions/queue/${appId}/approve`, {}, { headers: this.headers() }),
      );
      this.dossier.set(d);
      this.notice.set(`تم اعتماد القيد النهائي وتخصيص الرقم الجامعي ${d.universityNo}.`);
      await this.loadQueue();
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }

  async sendComm(event: Event, kind: 'visible' | 'internal'): Promise<void> {
    event.preventDefault();
    const d = this.dossier();
    const text = this.noteText().trim();
    if (!d || text.length < 3) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const endpoint = kind === 'visible' ? 'replies' : 'internal-notes';
      const updated = await firstValueFrom(
        this.http.post<Dossier>(
          `${environment.apiBaseUrl}/admissions/queue/${d.applicationId}/${endpoint}`,
          { body: text },
          { headers: this.headers() },
        ),
      );
      this.dossier.set(updated);
      this.noteText.set('');
      this.notice.set(kind === 'visible' ? 'تم إرسال الرد الظاهر للطالب.' : 'تم حفظ الملاحظة الداخلية المعزولة.');
    } catch (err) {
      this.handleError(err);
    } finally {
      this.busy.set(false);
    }
  }
}
