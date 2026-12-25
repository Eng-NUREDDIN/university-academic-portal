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
  isSyntheticDemo: boolean;
}

interface SectionView {
  sectionId: string;
  courseCode: string;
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
  hasTimeConflict: boolean;
  conflictWithCourse: string | null;
  isCurrentEnrollment: boolean;
  canEnroll: boolean;
  ineligibilityReason: string | null;
}

interface CourseItem {
  courseCode: string;
  titleAr: string;
  credits: number;
  yearLevel: number;
  prerequisiteCodes: string[];
  descriptionAr: string;
  alreadyPassed: boolean;
  currentlyEnrolled: boolean;
  enrolledSectionId: string | null;
  enrolledEnrollmentId: string | null;
  swapCount: number;
  eligible: boolean;
  reasons: string[];
  sections: SectionView[];
}

interface ActiveEnrollment {
  enrollmentId: string;
  courseCode: string;
  courseTitleAr: string;
  credits: number;
  sectionId: string;
  sectionLabel: string;
  instructorNameAr: string;
  roomCode: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  swapCount: number;
  maxSwaps: number;
}

interface CatalogPayload {
  term: TermInfo;
  summary: {
    currentCredits: number;
    maxCredits: number;
    enrolledCoursesCount: number;
    passedCoursesCodes: string[];
  };
  enrollments: ActiveEnrollment[];
  courses: CourseItem[];
  messageAr?: string;
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة S04–S05 · UC-06 / UC-07</span>
        <h1>المقررات والتسجيل وتبديل الشُّعب</h1>
        <p>فحص الأهلية على الخادم، حماية المقعد الأخير بمعاملات MongoDB الذرية، والتبديل الآمن للشُّعب.</p>
      </div>
      @if (catalog(); as c) {
        <span class="pill" [class.ok]="c.term.registrationWindowOpen" [class.warn]="!c.term.registrationWindowOpen">
          {{ c.term.registrationWindowOpen ? 'نافذة التسجيل مفتوحة' : 'نافذة التسجيل مغلقة' }}
        </span>
      }
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="feedbackError()" [class.banner-ok]="!feedbackError()">
        {{ feedback() }}
      </div>
    }

    @if (loading()) {
      <div class="empty-card">جارٍ تحميل الخطة الدراسية والشُّعب المتاحة...</div>
    } @else if (accessError()) {
      <div class="empty-card">
        <h3>يتطلب حساب طالب حالي (<span class="code-ltr">ACT-03</span>)</h3>
        <p>{{ accessError() }}</p>
      </div>
    } @else if (catalog(); as data) {
      <div class="stepper" role="list" aria-label="ملخص الفصل الدراسي">
        <div class="step" role="listitem">
          <span class="step-num">{{ data.term.academicYear }}</span>
          <h3>{{ data.term.titleAr }}</h3>
          <p>تبديل الشُّعب: {{ data.term.addDropWindowOpen ? 'متاح الآن' : 'مغلق (يتطلب استثناءً)' }}.</p>
        </div>
        <div class="step" role="listitem">
          <span class="step-num">{{ data.summary.currentCredits }} / {{ data.summary.maxCredits }}</span>
          <h3>الساعات المسجّلة</h3>
          <p>عدد المقررات المسجّلة حالياً: <strong>{{ data.summary.enrolledCoursesCount }}</strong> مقرر.</p>
        </div>
        <div class="step" role="listitem">
          <span class="step-num">FR-013</span>
          <h3>المقررات المجتازة سابقاً</h3>
          <p>
            @if (data.summary.passedCoursesCodes.length > 0) {
              @for (code of data.summary.passedCoursesCodes; track code) {
                <span class="code-ltr passed-chip">{{ code }}</span>
              }
            } @else {
              لا توجد مقررات مجتازة مسجّلة.
            }
          </p>
        </div>
      </div>

      @if (data.enrollments.length > 0) {
        <section class="panel-glass" aria-label="تسجيلاتي الحالية">
          <div class="section-head">
            <h2>تسجيلاتي الحالية</h2>
            <span class="muted">يمكنك التبديل إلى شعبة أخرى من بطاقة المقرر أدناه</span>
          </div>
          <div class="enrolled-list">
            @for (enr of data.enrollments; track enr.enrollmentId) {
              <div class="enrolled-row">
                <div>
                  <span class="code-ltr badge-code">{{ enr.courseCode }}</span>
                  <strong>{{ enr.courseTitleAr }}</strong>
                  <span class="muted"> — شعبة {{ enr.sectionLabel }} · {{ enr.dayOfWeek }} ({{ enr.startTime }}–{{ enr.endTime }}) · القاعة <span class="code-ltr">{{ enr.roomCode }}</span></span>
                </div>
                <div class="row-actions">
                  <span class="pill neutral">التبديلات: {{ enr.swapCount }}/{{ enr.maxSwaps }}</span>
                  <button
                    type="button"
                    class="btn-ghost"
                    [disabled]="busy() || !data.term.addDropWindowOpen"
                    (click)="drop(enr.enrollmentId, enr.courseCode)"
                  >
                    سحب المقرر
                  </button>
                </div>
              </div>
            }
          </div>
        </section>
      }

      <section class="courses-grid" aria-label="كتالوج المقررات والشعب">
        @for (course of data.courses; track course.courseCode) {
          <article class="course-card">
            <div class="course-head">
              <div>
                <div class="course-meta">
                  <span class="code-ltr badge-code">{{ course.courseCode }}</span>
                  <span class="muted">{{ course.credits }} ساعات · السنة {{ course.yearLevel }}</span>
                </div>
                <h3>{{ course.titleAr }}</h3>
                <p>{{ course.descriptionAr }}</p>
              </div>
              <div class="course-status">
                @if (course.alreadyPassed) {
                  <span class="pill ok">مجتاز</span>
                } @else if (course.currentlyEnrolled) {
                  <span class="pill ok">مسجّل</span>
                } @else if (course.eligible) {
                  <span class="pill neutral">مؤهل للتسجيل</span>
                } @else {
                  <span class="pill warn">غير مؤهل</span>
                }
              </div>
            </div>

            @if (course.prerequisiteCodes.length > 0) {
              <p class="prereq-line">
                المتطلبات السابقة:
                @for (p of course.prerequisiteCodes; track p) {
                  <span class="code-ltr prereq-chip">{{ p }}</span>
                }
              </p>
            }

            @if (!course.eligible && !course.currentlyEnrolled && course.reasons.length > 0) {
              <div class="reason-box">
                @for (r of course.reasons; track r) {
                  <span>• {{ r }}</span>
                }
              </div>
            }

            @if (course.sections.length > 0) {
              <div class="sections-table">
                @for (sec of course.sections; track sec.sectionId) {
                  <div class="section-row" [class.is-current]="sec.isCurrentEnrollment">
                    <div class="sec-main">
                      <strong>شعبة {{ sec.sectionLabel }}</strong>
                      <span class="muted">{{ sec.instructorNameAr }} · {{ sec.dayOfWeek }} ({{ sec.startTime }}–{{ sec.endTime }}) · <span class="code-ltr">{{ sec.roomCode }}</span></span>
                      @if (sec.ineligibilityReason && !sec.isCurrentEnrollment) {
                        <span class="sec-warn">{{ sec.ineligibilityReason }}</span>
                      }
                    </div>
                    <div class="sec-side">
                      <span
                        class="pill"
                        [class.ok]="sec.availableSeats > 3"
                        [class.warn]="sec.availableSeats > 0 && sec.availableSeats <= 3"
                        [class.err]="sec.availableSeats === 0"
                      >
                        {{ sec.availableSeats > 0 ? 'المتاح: ' + sec.availableSeats + '/' + sec.capacity : 'ممتلئة (' + sec.capacity + '/' + sec.capacity + ')' }}
                      </span>

                      @if (sec.isCurrentEnrollment) {
                        <span class="pill ok">شعبتك الحالية</span>
                      } @else if (course.currentlyEnrolled && course.enrolledEnrollmentId) {
                        <button
                          type="button"
                          class="btn-swap"
                          [disabled]="busy() || !data.term.addDropWindowOpen"
                          (click)="swap(course.enrolledEnrollmentId!, sec.sectionId, course.courseCode, sec.sectionLabel)"
                        >
                          تبديل إلى {{ sec.sectionLabel }}
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="btn-primary"
                          [disabled]="busy() || !sec.canEnroll"
                          (click)="enroll(sec.sectionId, course.courseCode, sec.sectionLabel)"
                        >
                          تسجيل
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </article>
        }
      </section>
    }
  `,
  styles: [
    `
      .banner {
        margin-bottom: 16px;
        padding: 12px 16px;
        border-radius: 12px;
        font-size: 0.92rem;
        border: 1px solid rgba(255, 255, 255, 0.35);
      }
      .banner-ok { background: rgba(20, 51, 38, 0.14); color: #143326; }
      .banner-err { background: rgba(160, 42, 42, 0.12); color: #7f1d1d; }
      .empty-card, .panel-glass, .course-card {
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(20, 51, 38, 0.14);
        border-radius: 16px;
        padding: 18px 20px;
        margin-bottom: 16px;
      }
      .section-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .section-head h2 { margin: 0; font-size: 1.05rem; }
      .enrolled-list { display: grid; gap: 10px; }
      .enrolled-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 10px 14px;
        border-radius: 12px;
        background: rgba(20, 51, 38, 0.06);
        border: 1px solid rgba(20, 51, 38, 0.1);
      }
      .row-actions { display: flex; align-items: center; gap: 8px; }
      .courses-grid { display: grid; gap: 16px; }
      .course-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        flex-wrap: wrap;
      }
      .course-meta { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
      .course-head h3 { margin: 0 0 4px; font-size: 1.08rem; }
      .course-head p { margin: 0; opacity: 0.82; font-size: 0.9rem; }
      .badge-code {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 8px;
        background: rgba(20, 51, 38, 0.12);
        color: #143326;
        font-size: 0.8rem;
        font-weight: 600;
        margin-inline-end: 6px;
      }
      .passed-chip, .prereq-chip {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 6px;
        background: rgba(20, 51, 38, 0.1);
        margin-inline-end: 6px;
        font-size: 0.78rem;
      }
      .prereq-line { margin: 10px 0 6px; font-size: 0.86rem; opacity: 0.85; }
      .reason-box {
        margin-top: 8px;
        padding: 8px 12px;
        border-radius: 10px;
        background: rgba(160, 100, 20, 0.1);
        color: #6b3f07;
        font-size: 0.86rem;
        display: grid;
        gap: 4px;
      }
      .sections-table { margin-top: 12px; display: grid; gap: 8px; }
      .section-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 10px 14px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.45);
        border: 1px solid rgba(20, 51, 38, 0.1);
      }
      .section-row.is-current {
        background: rgba(20, 51, 38, 0.08);
        border-color: rgba(20, 51, 38, 0.25);
      }
      .sec-main { display: grid; gap: 3px; }
      .sec-warn { font-size: 0.82rem; color: #8c2d19; }
      .sec-side { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .muted { opacity: 0.75; font-size: 0.85rem; }
      .btn-primary, .btn-swap, .btn-ghost {
        border-radius: 10px;
        padding: 7px 14px;
        font-size: 0.86rem;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid transparent;
        font-family: inherit;
      }
      .btn-primary { background: #143326; color: #f2ece1; }
      .btn-swap { background: rgba(20, 51, 38, 0.14); color: #143326; border-color: rgba(20, 51, 38, 0.25); }
      .btn-ghost { background: transparent; color: #7f1d1d; border-color: rgba(127, 29, 29, 0.25); }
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
  readonly accessError = signal('');
  readonly feedback = signal('');
  readonly feedbackError = signal(false);
  readonly catalog = signal<CatalogPayload | null>(null);

  private headers(extra?: Record<string, string>): HttpHeaders {
    let token: string | null = null;
    try {
      token = sessionStorage.getItem('portal_student_token');
    } catch {
      token = null;
    }
    const base: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    return new HttpHeaders({ ...base, ...(extra ?? {}) });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.accessError.set('');
    try {
      const data = await firstValueFrom(
        this.http.get<CatalogPayload>(`${environment.apiBaseUrl}/registration/catalog`, {
          headers: this.headers(),
        }),
      );
      this.catalog.set(data);
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 403) {
        this.accessError.set(err.error?.message ?? 'هذه الصفحة متاحة لحساب الطالب الحالي (ACT-03) فقط.');
      } else {
        this.setError(err, 'تعذّر تحميل بيانات المقررات والشُّعب.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  async enroll(sectionId: string, courseCode: string, label: string): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    const idempKey = `ui-${courseCode}-${sectionId}-${Date.now()}`;
    try {
      const data = await firstValueFrom(
        this.http.post<CatalogPayload>(
          `${environment.apiBaseUrl}/registration/enroll`,
          { sectionId },
          { headers: this.headers({ 'Idempotency-Key': idempKey }) },
        ),
      );
      this.catalog.set(data);
      this.feedbackError.set(false);
      this.feedback.set(data.messageAr ?? `تم تسجيل مقرر ${courseCode} (شعبة ${label}).`);
    } catch (err) {
      this.setError(err, 'تعذّر إتمام التسجيل.');
    } finally {
      this.busy.set(false);
    }
  }

  async swap(enrollmentId: string, targetSectionId: string, courseCode: string, label: string): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const data = await firstValueFrom(
        this.http.post<CatalogPayload>(
          `${environment.apiBaseUrl}/registration/swap`,
          { enrollmentId, targetSectionId },
          { headers: this.headers() },
        ),
      );
      this.catalog.set(data);
      this.feedbackError.set(false);
      this.feedback.set(data.messageAr ?? `تم تبديل ${courseCode} إلى الشعبة ${label}.`);
    } catch (err) {
      this.setError(err, 'تعذّر تبديل الشعبة وبقي مقعدك الحالي محفوظاً.');
    } finally {
      this.busy.set(false);
    }
  }

  async drop(enrollmentId: string, courseCode: string): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const data = await firstValueFrom(
        this.http.post<CatalogPayload>(
          `${environment.apiBaseUrl}/registration/enrollments/${enrollmentId}/drop`,
          {},
          { headers: this.headers() },
        ),
      );
      this.catalog.set(data);
      this.feedbackError.set(false);
      this.feedback.set(data.messageAr ?? `تم سحب مقرر ${courseCode}.`);
    } catch (err) {
      this.setError(err, 'تعذّر سحب المقرر.');
    } finally {
      this.busy.set(false);
    }
  }

  private setError(err: unknown, fallback: string): void {
    this.feedbackError.set(true);
    if (err instanceof HttpErrorResponse) {
      const msg = typeof err.error?.message === 'string' ? err.error.message : fallback;
      this.feedback.set(msg);
      return;
    }
    this.feedback.set(fallback);
  }
}
