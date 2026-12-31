import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

type HubTab = 'notifications' | 'audit' | 'waitlist' | 'attendance' | 'campus' | 'clearance';

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الخدمات الذكية المتقدمة · 10 ميزات متكاملة</span>
        <h1>المركز الذكي للطالب</h1>
        <p>الإشعارات، تدقيق الخطة ومحاكاة الاختصاص، قوائم الانتظار، الحضور والأعذار، الامتحانات والساعات المكتبية، وبراءة الذمة ورموز QR.</p>
      </div>
    </div>

    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn" [class.active]="tab() === 'notifications'" (click)="switchTab('notifications')">
        الإشعارات @if (unread() > 0) { <span class="badge">{{ unread() }}</span> }
      </button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'audit'" (click)="switchTab('audit')">تدقيق الخطة (ماذا لو)</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'waitlist'" (click)="switchTab('waitlist')">قائمة الانتظار</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'attendance'" (click)="switchTab('attendance')">الحضور والأعذار</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'campus'" (click)="switchTab('campus')">الامتحانات والساعات المكتبية</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'clearance'" (click)="switchTab('clearance')">براءة الذمة ورموز QR</button>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (tab() === 'notifications') {
      <section class="panel-glass">
        <div class="head-row">
          <h2>مركز الإشعارات الموحّد</h2>
          <button type="button" class="btn-outline btn-sm" (click)="markAllRead()">تحديد الكل كمقروء</button>
        </div>
        @for (n of notifications(); track n.notificationId) {
          <div class="row-card" [class.unread]="!n.isRead">
            <div>
              <strong>{{ n.titleAr }}</strong>
              <p class="muted" style="margin:3px 0 0;">{{ n.bodyAr }}</p>
            </div>
            @if (!n.isRead) {
              <button type="button" class="btn-primary btn-sm" (click)="markRead(n.notificationId)">قرأتها</button>
            } @else {
              <span class="pill neutral">مقروء</span>
            }
          </div>
        } @empty {
          <p class="muted">لا توجد إشعارات حالياً.</p>
        }
      </section>
    } @else if (tab() === 'audit') {
      @if (audit(); as a) {
        <section class="panel-glass">
          <div class="head-row">
            <h2>محاكاة «ماذا لو» للاختصاص: {{ a.selectedMajorLabelAr }}</h2>
            <div class="chips">
              @for (m of a.availableMajors; track m.code) {
                <button type="button" class="btn-outline btn-sm" [class.active-chip]="a.selectedMajor === m.code" (click)="loadAudit(m.code)">
                  {{ m.labelAr }}
                </button>
              }
            </div>
          </div>
          <div class="progress-wrap">
            <div class="progress-bar" [style.width.%]="a.progressPct"></div>
          </div>
          <p class="muted">نسبة الإنجاز: <strong>{{ a.progressPct }}%</strong> · منجز: {{ a.completedCredits }} س · جارٍ: {{ a.inProgressCredits }} س · متبقٍ: {{ a.remainingCredits }} س</p>
          @for (item of a.items; track item.courseCode) {
            <div class="row-card">
              <div><span class="code-ltr badge-code">{{ item.courseCode }}</span> <strong>{{ item.titleAr }}</strong> ({{ item.credits }} س)</div>
              <span class="pill" [class.ok]="item.status === 'COMPLETED'" [class.warn]="item.status === 'IN_PROGRESS'" [class.neutral]="item.status === 'REMAINING'">
                {{ item.status === 'COMPLETED' ? 'منجز' : item.status === 'IN_PROGRESS' ? 'مسجّل حالياً' : 'متبقٍ' }}
              </span>
            </div>
          }
        </section>
      }
    } @else if (tab() === 'waitlist') {
      <section class="panel-glass">
        <h2>قوائم الانتظار الذكية</h2>
        <form class="inline-form" (submit)="joinWaitlist($event)">
          <input type="text" [value]="wlSectionId()" (input)="wlSectionId.set($any($event.target).value)" placeholder="معرّف الشعبة الممتلئة (مثال: sec-cs102-c)" />
          <button type="submit" class="btn-primary">انضمام لقائمة الانتظار</button>
        </form>
        @for (w of waitlist(); track w.waitlistId) {
          <div class="row-card">
            <div><span class="code-ltr badge-code">{{ w.courseCode }}</span> <strong>{{ w.sectionId }}</strong> · الترتيب: {{ w.position || '—' }}</div>
            <div class="chips">
              <span class="pill" [class.ok]="w.status === 'OFFERED' || w.status === 'CONFIRMED'" [class.neutral]="w.status === 'WAITING'">{{ w.status }}</span>
              @if (w.status === 'OFFERED') {
                <button type="button" class="btn-primary btn-sm" (click)="confirmWaitlist(w.waitlistId)">تأكيد المقعد</button>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد طلبات في قوائم الانتظار.</p>
        }
      </section>
    } @else if (tab() === 'attendance') {
      <section class="panel-glass">
        <div class="head-row">
          <h2>تسجيل الحضور بـ QR متجدّد (30 ثانية)</h2>
          <span class="pill" [class.ok]="!attWarning()" [class.warn]="attWarning()">نسبة الحضور: {{ attPct() }}%</span>
        </div>
        <form class="inline-form" (submit)="checkIn($event)">
          <input type="text" [value]="attSessionId()" (input)="attSessionId.set($any($event.target).value)" placeholder="معرّف الجلسة (مثال: att-...)" />
          <input type="text" [value]="attToken()" (input)="attToken.set($any($event.target).value)" placeholder="الرمز المتجدّد الظاهر على شاشة القاعة" />
          <button type="submit" class="btn-primary">تسجيل حضوري</button>
        </form>
      </section>

      <section class="panel-glass">
        <h3>تقديم عذر غياب رقمي (يُزامَن تلقائياً مع سجل الغياب عند الموافقة)</h3>
        <form class="inline-form" (submit)="submitExcuse($event)">
          <input type="text" [value]="excCourse()" (input)="excCourse.set($any($event.target).value)" placeholder="رمز المقرر (مثال: CS102)" />
          <input type="text" [value]="excReason()" (input)="excReason.set($any($event.target).value)" placeholder="السبب (تقرير طبي / مشاركة رسمية…)" />
          <button type="submit" class="btn-primary">إرسال العذر</button>
        </form>
        @for (e of excuses(); track e.excuseId) {
          <div class="row-card">
            <div><strong>{{ e.courseCode }}</strong> — <span class="muted">{{ e.reasonAr }}</span></div>
            <span class="pill neutral">{{ e.status }}</span>
          </div>
        }
      </section>
    } @else if (tab() === 'campus') {
      <section class="panel-glass">
        <h2>بطاقة القاعات والمقاعد الامتحانية</h2>
        @for (ex of exams(); track ex.examId) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ ex.courseCode }}</span>
              <strong>{{ ex.courseTitleAr }}</strong>
              <div class="muted">{{ ex.examDate }} · {{ ex.startTime }} · القاعة {{ ex.roomCode }} · المراقب: {{ ex.proctorNameAr }}</div>
            </div>
            @if (ex.myAllocation; as al) {
              <span class="pill ok">مقعدك: <span class="code-ltr">{{ al.seat_no }}</span></span>
            }
          </div>
        } @empty {
          <p class="muted">لا توجد امتحانات مجدولة بعد.</p>
        }
      </section>

      <section class="panel-glass">
        <h2>حجز الساعات المكتبية للمدرّسين</h2>
        @for (sl of officeHours(); track sl.slotId) {
          <div class="row-card">
            <div>
              <strong>{{ sl.instructorNameAr }}</strong>
              <div class="muted">{{ sl.dayOfWeek }} ({{ sl.startTime }}–{{ sl.endTime }}) · {{ sl.locationAr }} · متاح {{ sl.availableSpots }}/{{ sl.maxStudents }}</div>
            </div>
            <button type="button" class="btn-primary btn-sm" [disabled]="sl.availableSpots === 0" (click)="bookSlot(sl.slotId)">حجز موعد</button>
          </div>
        } @empty {
          <p class="muted">لا توجد ساعات مكتبية متاحة حالياً.</p>
        }
      </section>
    } @else {
      <section class="panel-glass">
        <h2>براءة الذمة الإلكترونية للتخرج (5 أقسام)</h2>
        @if (clearance(); as c) {
          <p class="muted">الحالة العامة: <strong>{{ c.overallStatus === 'CLEARANCE_COMPLETE' ? 'مكتملة وجاهزة لاستلام مصدّقة التخرج ✓' : 'قيد الاستكمال' }}</strong></p>
          @for (item of c.items; track item.department) {
            <div class="row-card">
              <strong>{{ item.labelAr }}</strong>
              <span class="pill" [class.ok]="item.status === 'CLEARED'" [class.warn]="item.status === 'HOLD'" [class.neutral]="item.status === 'PENDING'">
                {{ item.status === 'CLEARED' ? 'مبرّأ ✓' : item.status === 'HOLD' ? 'معلّق بملاحظة' : 'قيد الانتظار' }}
              </span>
            </div>
          }
        }
      </section>

      <section class="panel-glass">
        <h2>الوثائق الموثّقة برمز QR</h2>
        @for (v of verifications(); track v.verifyCode) {
          <div class="row-card">
            <div>
              <span class="code-ltr badge-code">{{ v.verifyCode }}</span>
              <strong>{{ v.docTitleAr }}</strong>
              <div class="muted">البصمة: <span class="code-ltr">{{ v.signature }}</span></div>
            </div>
            <span class="pill" [class.ok]="v.status === 'VALID'" [class.warn]="v.status !== 'VALID'">{{ v.status }}</span>
          </div>
        } @empty {
          <p class="muted">لا توجد وثائق موثّقة برمز QR بعد.</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .tabs, .chips, .inline-form { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
      .tab-btn { font-family: inherit; padding: 7px 13px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.18); background: rgba(255,255,255,0.5); color: #143326; font-weight: 600; cursor: pointer; font-size: 0.85rem; }
      .tab-btn.active { background: #143326; color: #f2ece1; border-color: transparent; }
      .badge { display: inline-block; margin-inline-start: 4px; padding: 1px 6px; border-radius: 999px; background: #b91c1c; color: #fff; font-size: 0.72rem; }
      .banner { margin-bottom: 12px; padding: 10px 14px; border-radius: 12px; font-size: 0.9rem; }
      .banner-ok { background: rgba(20,51,38,0.14); color: #143326; }
      .banner-err { background: rgba(160,42,42,0.12); color: #7f1d1d; }
      .panel-glass { background: rgba(255,255,255,0.56); backdrop-filter: blur(14px); border: 1px solid rgba(20,51,38,0.14); border-radius: 16px; padding: 16px 18px; margin-bottom: 14px; }
      .head-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
      h2, h3 { margin: 0 0 8px; }
      .row-card { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding: 9px 12px; border-radius: 11px; background: rgba(255,255,255,0.45); border: 1px solid rgba(20,51,38,0.1); margin-bottom: 8px; }
      .row-card.unread { border-color: rgba(20,51,38,0.38); background: rgba(20,51,38,0.08); }
      .progress-wrap { height: 12px; border-radius: 999px; background: rgba(20,51,38,0.1); overflow: hidden; margin-bottom: 8px; }
      .progress-bar { height: 100%; background: #143326; }
      .inline-form input { flex: 1; min-width: 180px; padding: 8px 11px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.85); font-family: inherit; }
      .badge-code { padding: 2px 7px; border-radius: 7px; background: rgba(20,51,38,0.12); color: #143326; font-size: 0.78rem; margin-inline-end: 6px; }
      .muted { opacity: 0.74; font-size: 0.84rem; }
      .active-chip { background: rgba(20,51,38,0.15) !important; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
      .btn-sm { padding: 5px 10px; font-size: 0.82rem; }
      button:disabled { opacity: 0.45; cursor: not-allowed; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly tab = signal<HubTab>('notifications');
  readonly feedback = signal('');
  readonly isErr = signal(false);

  readonly notifications = signal<any[]>([]);
  readonly unread = signal(0);
  readonly audit = signal<any | null>(null);
  readonly waitlist = signal<any[]>([]);
  readonly attPct = signal(100);
  readonly attWarning = signal(false);
  readonly excuses = signal<any[]>([]);
  readonly exams = signal<any[]>([]);
  readonly officeHours = signal<any[]>([]);
  readonly clearance = signal<any | null>(null);
  readonly verifications = signal<any[]>([]);

  readonly wlSectionId = signal('sec-cs102-c');
  readonly attSessionId = signal('');
  readonly attToken = signal('');
  readonly excCourse = signal('CS102');
  readonly excReason = signal('');

  async ngOnInit(): Promise<void> {
    await this.switchTab('notifications');
  }

  async switchTab(next: HubTab): Promise<void> {
    this.tab.set(next);
    this.feedback.set('');
    try {
      if (next === 'notifications') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/notifications/my`));
        this.notifications.set(res.notifications);
        this.unread.set(res.unreadCount);
      } else if (next === 'audit') {
        await this.loadAudit('SE');
      } else if (next === 'waitlist') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/waitlist/my`));
        this.waitlist.set(res.waitlist);
      } else if (next === 'attendance') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/attendance/my`));
        this.attPct.set(res.attendancePct);
        this.attWarning.set(res.deprivationWarning);
        this.excuses.set(res.excuses);
      } else if (next === 'campus') {
        const [ex, oh]: any[] = await Promise.all([
          firstValueFrom(this.http.get(`${environment.apiBaseUrl}/campus-ops/exams`)),
          firstValueFrom(this.http.get(`${environment.apiBaseUrl}/campus-ops/office-hours`)),
        ]);
        this.exams.set(ex.exams);
        this.officeHours.set(oh.slots);
      } else {
        const [cl, vr]: any[] = await Promise.all([
          firstValueFrom(this.http.get(`${environment.apiBaseUrl}/verification/clearance/my`)),
          firstValueFrom(this.http.get(`${environment.apiBaseUrl}/verification/my`)),
        ]);
        this.clearance.set(cl);
        this.verifications.set(vr.verifications);
      }
    } catch (err) { this.fail(err); }
  }

  async markRead(id: string) {
    const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/notifications/${id}/read`, {}));
    this.notifications.set(res.notifications); this.unread.set(res.unreadCount);
  }
  async markAllRead() {
    const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/notifications/read-all`, {}));
    this.notifications.set(res.notifications); this.unread.set(res.unreadCount);
  }
  async loadAudit(major: string) {
    const res = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/waitlist/degree-audit`, { params: { major } }));
    this.audit.set(res);
  }
  async joinWaitlist(e: Event) {
    e.preventDefault();
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/waitlist/join`, { sectionId: this.wlSectionId() }));
      this.waitlist.set(res.waitlist); this.ok('تم الانضمام إلى قائمة الانتظار.');
    } catch (err) { this.fail(err); }
  }
  async confirmWaitlist(id: string) {
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/waitlist/${id}/confirm`, {}));
      this.waitlist.set(res.waitlist); this.ok('تم تأكيد مقعدك بنجاح.');
    } catch (err) { this.fail(err); }
  }
  async checkIn(e: Event) {
    e.preventDefault();
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/attendance/sessions/${this.attSessionId()}/check-in`, { token: this.attToken() }));
      this.attPct.set(res.attendancePct); this.attWarning.set(res.deprivationWarning); this.ok(res.messageAr);
    } catch (err) { this.fail(err); }
  }
  async submitExcuse(e: Event) {
    e.preventDefault();
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/attendance/excuses`, { courseCode: this.excCourse(), reasonAr: this.excReason(), excuseType: 'MEDICAL' }));
      this.excuses.set(res.excuses); this.excReason.set(''); this.ok('تم إرسال عذر الغياب بنجاح.');
    } catch (err) { this.fail(err); }
  }
  async bookSlot(slotId: string) {
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/campus-ops/office-hours/${slotId}/book`, { topicAr: 'مناقشة مقرر / مشروع عملي' }));
      this.officeHours.set(res.slots); this.ok('تم حجز الساعة المكتبية بنجاح.');
    } catch (err) { this.fail(err); }
  }

  private ok(msg: string) { this.isErr.set(false); this.feedback.set(msg); }
  private fail(err: unknown) {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : 'تعذّر إتمام العملية.');
  }
}
