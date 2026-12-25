import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface DocCatalogItem {
  docTypeCode: string;
  titleAr: string;
  deliveryMode: 'DIGITAL' | 'PHYSICAL_STAMPED';
  requiredApproverRole: string;
  eligible: boolean;
}

interface DocRequestItem {
  docRequestId: string;
  requestNo: string;
  docTitleAr: string;
  deliveryMode: string;
  purposeAr: string;
  status: string;
  rejectionReasonAr: string | null;
  pickupReceiptNo: string | null;
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة S10–S11 · FR-011 / FR-029 / POL-10</span>
        <h1>طلبات الوثائق الرسمية</h1>
        <p>فصل وثائق الطالب الحالي (<span class="code-ltr">ACT-03</span>) عن وثائق الخريج (<span class="code-ltr">ACT-04</span>) وتحديد الوثائق الرقمية مقابل المختومة ورقياً.</p>
      </div>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (loading()) {
      <div class="panel-glass">جارٍ تحميل كتالوج الوثائق…</div>
    } @else {
      <section class="panel-glass">
        <h2>كتالوج الوثائق المتاحة</h2>
        <div class="purpose-row">
          <input
            type="text"
            [value]="purpose()"
            (input)="purpose.set($any($event.target).value)"
            placeholder="سبب الطلب (مثال: تقديم لجهة رسمية أو جهة عمل)…"
          />
        </div>
        <div class="grid">
          @for (item of catalog(); track item.docTypeCode) {
            <div class="row-card">
              <div>
                <strong>{{ item.titleAr }}</strong>
                <div class="muted">
                  {{ item.deliveryMode === 'DIGITAL' ? 'إصدار رقمي' : 'استلام ورقي مختوم' }}
                  · الاعتماد: <span class="code-ltr">{{ item.requiredApproverRole }}</span>
                </div>
              </div>
              @if (item.eligible) {
                <button type="button" class="btn-primary" [disabled]="busy()" (click)="submit(item.docTypeCode)">
                  طلب الوثيقة
                </button>
              } @else {
                <span class="pill warn">غير متاحة لدورك</span>
              }
            </div>
          }
        </div>
      </section>

      <section class="panel-glass">
        <h2>طلباتي السابقة</h2>
        @for (r of requests(); track r.docRequestId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ r.requestNo }}</span>
              <strong>{{ r.docTitleAr }}</strong>
              <p class="muted" style="margin:4px 0 0;">الغرض: {{ r.purposeAr }}</p>
              @if (r.rejectionReasonAr) {
                <p class="err-note">سبب الرفض: {{ r.rejectionReasonAr }}</p>
              }
              @if (r.pickupReceiptNo) {
                <p class="ok-note">مرجع التسليم: <span class="code-ltr">{{ r.pickupReceiptNo }}</span></p>
              }
            </div>
            <span class="pill neutral">{{ statusLabel(r.status) }}</span>
          </div>
        } @empty {
          <p class="muted">لم تقدّم أي طلبات وثائق حتى الآن.</p>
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
      .purpose-row { margin-bottom: 12px; }
      .purpose-row input { width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.8); font-family: inherit; }
      .grid { display: grid; gap: 8px; }
      .row-card {
        display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
        padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.45);
        border: 1px solid rgba(20, 51, 38, 0.1);
      }
      .badge-code { padding: 2px 8px; border-radius: 8px; background: rgba(20, 51, 38, 0.12); color: #143326; font-size: 0.8rem; margin-inline-end: 8px; }
      .muted { opacity: 0.75; font-size: 0.85rem; }
      .err-note { margin: 4px 0 0; font-size: 0.84rem; color: #7f1d1d; }
      .ok-note { margin: 4px 0 0; font-size: 0.84rem; color: #143326; font-weight: 600; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
      button:disabled { opacity: 0.45; cursor: not-allowed; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly isErr = signal(false);
  readonly catalog = signal<DocCatalogItem[]>([]);
  readonly requests = signal<DocRequestItem[]>([]);
  readonly purpose = signal('تقديم لجهة رسمية');

  private headers(): HttpHeaders {
    let token: string | null = null;
    try { token = sessionStorage.getItem('portal_student_token'); } catch { token = null; }
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      SUBMITTED: 'مُرسل',
      UNDER_REVIEW: 'قيد المراجعة',
      APPROVED_DIGITAL: 'جاهز رقمياً',
      AWAITING_PICKUP: 'بانتظار الاستلام الورقي',
      DELIVERED: 'تم التسليم',
      REJECTED: 'مرفوض',
    };
    return map[status] ?? status;
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<{ catalog: DocCatalogItem[]; requests: DocRequestItem[] }>(
          `${environment.apiBaseUrl}/documents/my-requests`,
          { headers: this.headers() },
        ),
      );
      this.catalog.set(res.catalog);
      this.requests.set(res.requests);
    } catch (err) {
      this.showErr(err, 'تعذّر تحميل طلبات الوثائق.');
    } finally {
      this.loading.set(false);
    }
  }

  async submit(docTypeCode: string): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<{ catalog: DocCatalogItem[]; requests: DocRequestItem[]; requestNo: string }>(
          `${environment.apiBaseUrl}/documents/requests`,
          { docTypeCode, purposeAr: this.purpose() },
          { headers: this.headers() },
        ),
      );
      this.catalog.set(res.catalog);
      this.requests.set(res.requests);
      this.isErr.set(false);
      this.feedback.set(`تم تقديم طلب الوثيقة برقم ${res.requestNo} بنجاح.`);
    } catch (err) {
      this.showErr(err, 'تعذّر تقديم طلب الوثيقة.');
    } finally {
      this.busy.set(false);
    }
  }

  private showErr(err: unknown, fallback: string): void {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : fallback);
  }
}
