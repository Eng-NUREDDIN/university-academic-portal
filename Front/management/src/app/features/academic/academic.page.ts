import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../platform/auth.service';

interface TermInfo {
  termId: string;
  titleAr: string;
  academicYear: string;
  registrationWindowOpen: boolean;
  addDropWindowOpen: boolean;
  maxCredits: number;
  maxSwapsPerCourse: number;
}

interface ManagedSection {
  sectionId: string;
  courseCode: string;
  courseTitleAr: string;
  credits: number;
  sectionLabel: string;
  instructorNameAr: string;
  roomCode: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  capacity: number;
  enrolledCount: number;
  availableSeats: number;
  status: 'OPEN' | 'CLOSED';
}

interface OfferingsPayload {
  term: TermInfo;
  sections: ManagedSection[];
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة S04–S05 · إدارة الطرح والسعات</span>
        <h1>الشؤون الأكاديمية</h1>
        <p>إدارة سعات الشُّعب وحالتها اللحظية والتحكم في نوافذ التسجيل والسحب والإضافة.</p>
      </div>
      @if (data(); as d) {
        <span class="pill" [class.ok]="d.term.registrationWindowOpen" [class.warn]="!d.term.registrationWindowOpen">
          {{ d.term.titleAr }}
        </span>
      }
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="feedbackError()" [class.banner-ok]="!feedbackError()">
        {{ feedback() }}
      </div>
    }

    @if (loading()) {
      <div class="panel-glass">جارٍ تحميل الشُّعب وإعدادات الفصل...</div>
    } @else if (data(); as payload) {
      <section class="panel-glass windows-bar" aria-label="نوافذ التسجيل">
        <div>
          <strong>نوافذ الفصل الدراسي ({{ payload.term.academicYear }})</strong>
          <p class="muted">تعديل النوافذ محصور بـ <span class="code-ltr">ACT-07</span> أو <span class="code-ltr">ACT-08</span>.</p>
        </div>
        <div class="win-actions">
          <button
            type="button"
            class="btn-toggle"
            [disabled]="busy() || !canToggleWindows()"
            (click)="toggleWindow('registrationWindowOpen', !payload.term.registrationWindowOpen)"
          >
            التسجيل: {{ payload.term.registrationWindowOpen ? 'مفتوح ✓' : 'مغلق' }}
          </button>
          <button
            type="button"
            class="btn-toggle"
            [disabled]="busy() || !canToggleWindows()"
            (click)="toggleWindow('addDropWindowOpen', !payload.term.addDropWindowOpen)"
          >
            تبديل الشُّعب: {{ payload.term.addDropWindowOpen ? 'مفتوح ✓' : 'مغلق' }}
          </button>
        </div>
      </section>

      <section class="panel-glass" aria-label="جدول الشُّعب والسعات">
        <div class="sections-grid">
          @for (sec of payload.sections; track sec.sectionId) {
            <div class="sec-card">
              <div class="sec-info">
                <div class="sec-title">
                  <span class="code-ltr badge-code">{{ sec.courseCode }}</span>
                  <strong>{{ sec.courseTitleAr }} — شعبة {{ sec.sectionLabel }}</strong>
                </div>
                <span class="muted">
                  {{ sec.instructorNameAr }} · {{ sec.dayOfWeek }} ({{ sec.startTime }}–{{ sec.endTime }}) · القاعة <span class="code-ltr">{{ sec.roomCode }}</span>
                </span>
              </div>

              <div class="sec-controls">
                <span
                  class="pill"
                  [class.ok]="sec.availableSeats > 3"
                  [class.warn]="sec.availableSeats > 0 && sec.availableSeats <= 3"
                  [class.err]="sec.availableSeats === 0"
                >
                  المسجّل: {{ sec.enrolledCount }} / {{ sec.capacity }} (متاح {{ sec.availableSeats }})
                </span>

                <button
                  type="button"
                  class="btn-small"
                  [disabled]="busy()"
                  (click)="adjustCapacity(sec, sec.capacity + 1)"
                >
                  + مقعد
                </button>
                <button
                  type="button"
                  class="btn-small"
                  [disabled]="busy() || sec.capacity <= sec.enrolledCount"
                  (click)="adjustCapacity(sec, sec.capacity - 1)"
                >
                  − مقعد
                </button>
                <button
                  type="button"
                  class="btn-status"
                  [disabled]="busy()"
                  (click)="toggleStatus(sec)"
                >
                  {{ sec.status === 'OPEN' ? 'إغلاق الشعبة' : 'فتح الشعبة' }}
                </button>
              </div>
            </div>
          }
        </div>
      </section>
    }
  `,
  styles: [
    `
      .banner { margin-bottom: 16px; padding: 12px 16px; border-radius: 12px; font-size: 0.92rem; }
      .banner-ok { background: rgba(20, 51, 38, 0.14); color: #143326; }
      .banner-err { background: rgba(160, 42, 42, 0.12); color: #7f1d1d; }
      .panel-glass {
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(20, 51, 38, 0.14);
        border-radius: 16px;
        padding: 18px 20px;
        margin-bottom: 16px;
      }
      .windows-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      .windows-bar p { margin: 4px 0 0; }
      .win-actions { display: flex; gap: 8px; flex-wrap: wrap; }
      .sections-grid { display: grid; gap: 10px; }
      .sec-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        flex-wrap: wrap;
        padding: 12px 14px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.45);
        border: 1px solid rgba(20, 51, 38, 0.1);
      }
      .sec-title { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap; }
      .badge-code {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 8px;
        background: rgba(20, 51, 38, 0.12);
        color: #143326;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .sec-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .muted { opacity: 0.76; font-size: 0.85rem; }
      button {
        font-family: inherit;
        border-radius: 10px;
        padding: 6px 12px;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid rgba(20, 51, 38, 0.2);
        background: rgba(255, 255, 255, 0.7);
        color: #143326;
      }
      .btn-toggle { background: #143326; color: #f2ece1; border-color: transparent; }
      button:disabled { opacity: 0.45; cursor: not-allowed; }
      .pill.err { background: rgba(160, 42, 42, 0.14); color: #7f1d1d; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly feedbackError = signal(false);
  readonly data = signal<OfferingsPayload | null>(null);

  canToggleWindows(): boolean {
    const role = this.auth.user()?.role;
    return role === 'ACT-07' || role === 'ACT-08';
  }

  private headers(): HttpHeaders {
    let token: string | null = null;
    try {
      token = sessionStorage.getItem('portal_management_token');
    } catch {
      token = null;
    }
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<OfferingsPayload>(`${environment.apiBaseUrl}/registration/manage/offerings`, {
          headers: this.headers(),
        }),
      );
      this.data.set(res);
    } catch (err) {
      this.setError(err, 'تعذّر تحميل بيانات الشُّعب.');
    } finally {
      this.loading.set(false);
    }
  }

  async adjustCapacity(sec: ManagedSection, capacity: number): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.patch<OfferingsPayload>(
          `${environment.apiBaseUrl}/registration/manage/sections/${sec.sectionId}`,
          { capacity },
          { headers: this.headers() },
        ),
      );
      this.data.set(res);
      this.feedbackError.set(false);
      this.feedback.set(`تم تحديث سعة ${sec.courseCode} (${sec.sectionLabel}) إلى ${capacity}.`);
    } catch (err) {
      this.setError(err, 'تعذّر تعديل سعة الشعبة.');
    } finally {
      this.busy.set(false);
    }
  }

  async toggleStatus(sec: ManagedSection): Promise<void> {
    const status = sec.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.patch<OfferingsPayload>(
          `${environment.apiBaseUrl}/registration/manage/sections/${sec.sectionId}`,
          { status },
          { headers: this.headers() },
        ),
      );
      this.data.set(res);
      this.feedbackError.set(false);
      this.feedback.set(`تم ${status === 'OPEN' ? 'فتح' : 'إغلاق'} الشعبة ${sec.courseCode} (${sec.sectionLabel}).`);
    } catch (err) {
      this.setError(err, 'تعذّر تغيير حالة الشعبة.');
    } finally {
      this.busy.set(false);
    }
  }

  async toggleWindow(field: 'registrationWindowOpen' | 'addDropWindowOpen', value: boolean): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.patch<OfferingsPayload>(
          `${environment.apiBaseUrl}/registration/manage/windows`,
          { [field]: value },
          { headers: this.headers() },
        ),
      );
      this.data.set(res);
      this.feedbackError.set(false);
      this.feedback.set('تم تحديث حالة نافذة الفصل الدراسي بنجاح.');
    } catch (err) {
      this.setError(err, 'تعذّر تحديث حالة النافذة.');
    } finally {
      this.busy.set(false);
    }
  }

  private setError(err: unknown, fallback: string): void {
    this.feedbackError.set(true);
    if (err instanceof HttpErrorResponse) {
      this.feedback.set(typeof err.error?.message === 'string' ? err.error.message : fallback);
      return;
    }
    this.feedback.set(fallback);
  }
}
