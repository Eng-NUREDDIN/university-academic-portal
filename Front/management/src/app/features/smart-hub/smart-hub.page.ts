import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

type MgmtHubTab = 'notifications' | 'qr' | 'clearance' | 'attendance' | 'exams' | 'alerts';

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">أدوات الأتمتة المتقدمة للكادر والإدارة</span>
        <h1>المركز الذكي للإدارة والكادر</h1>
        <p>إشعارات جماعية، إصدار رموز QR للتحقق، براءة الذمة، جلسات الحضور المتجدّد والأعذار، الامتحانات والساعات المكتبية، والإنذار المبكّر.</p>
      </div>
    </div>

    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn" [class.active]="tab() === 'notifications'" (click)="switchTab('notifications')">إشعارات جماعية</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'qr'" (click)="switchTab('qr')">توثيق الوثائق (QR)</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'clearance'" (click)="switchTab('clearance')">براءة الذمة</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'attendance'" (click)="switchTab('attendance')">الحضور والأعذار</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'exams'" (click)="switchTab('exams')">الامتحانات والساعات المكتبية</button>
      <button type="button" class="tab-btn" [class.active]="tab() === 'alerts'" (click)="switchTab('alerts')">الإنذار المبكّر</button>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (tab() === 'notifications') {
      <section class="panel-glass">
        <h2>إرسال إشعار لمجموعة مستخدمين</h2>
        <form class="inline-form" (submit)="broadcast($event)">
          <select [value]="ntfRole()" (change)="ntfRole.set($any($event.target).value)">
            <option value="ACT-03">الطلاب الحاليون (ACT-03)</option>
            <option value="ACT-05">أعضاء الهيئة التدريسية (ACT-05)</option>
            <option value="ACT-04">الخريجون (ACT-04)</option>
          </select>
          <input type="text" [value]="ntfTitle()" (input)="ntfTitle.set($any($event.target).value)" placeholder="عنوان الإشعار" />
          <input type="text" [value]="ntfBody()" (input)="ntfBody.set($any($event.target).value)" placeholder="نص الإشعار…" />
          <button type="submit" class="btn-primary">إرسال</button>
        </form>
      </section>
    } @else if (tab() === 'qr') {
      <section class="panel-glass">
        <h2>إصدار رمز تحقق QR لوثيقة رسمية</h2>
        <form class="inline-form" (submit)="issueQr($event)">
          <input type="text" [value]="qrStudent()" (input)="qrStudent.set($any($event.target).value)" placeholder="معرّف الطالب (مثال: demo-act-04)" />
          <input type="text" [value]="qrTitle()" (input)="qrTitle.set($any($event.target).value)" placeholder="اسم الوثيقة (مثال: مصدّقة تخرج رسمية)" />
          <button type="submit" class="btn-primary">إصدار رمز QR</button>
        </form>
        @if (issuedQr(); as q) {
          <div class="qr-card">
            <strong>رمز التحقق: <span class="code-ltr">{{ q.verifyCode }}</span></strong>
            <div class="muted">البصمة الرقمية SHA-256: <span class="code-ltr">{{ q.signature }}</span></div>
            <div class="muted">رابط التحقق العام: <span class="code-ltr">{{ q.verifyPath }}</span></div>
          </div>
        }
      </section>
    } @else if (tab() === 'clearance') {
      <section class="panel-glass">
        <h2>قوائم براءة الذمة الإلكترونية</h2>
        @for (c of clearances(); track c.studentUserId) {
          <div class="card-block">
            <strong>{{ c.studentNameAr }}</strong> — <span class="pill neutral">{{ c.overallStatus }}</span>
            <div class="dept-grid">
              @for (it of c.items; track it.department) {
                <div class="dept-item">
                  <span>{{ it.labelAr }}: <strong>{{ it.status }}</strong></span>
                  <button type="button" class="btn-outline btn-sm" (click)="clearDept(c.studentUserId, it.department)">تبرئة ✓</button>
                </div>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد ملفات براءة ذمة مفتوحة بعد.</p>
        }
      </section>
    } @else if (tab() === 'attendance') {
      <section class="panel-glass">
        <h2>فتح جلسة حضور برمز QR متجدّد كل 30 ثانية</h2>
        <form class="inline-form" (submit)="openAttSession($event)">
          <input type="text" [value]="attCourse()" (input)="attCourse.set($any($event.target).value)" placeholder="المقرر (CS102)" />
          <input type="text" [value]="attSection()" (input)="attSection.set($any($event.target).value)" placeholder="الشعبة (sec-cs102-a)" />
          <button type="submit" class="btn-primary">فتح جلسة حضور</button>
        </form>
        @if (activeAtt(); as a) {
          <div class="qr-card">
            <div>معرّف الجلسة: <strong class="code-ltr">{{ a.sessionId }}</strong></div>
            <div class="big-token code-ltr">{{ a.currentToken }}</div>
            <button type="button" class="btn-outline btn-sm" (click)="refreshAttToken(a.sessionId)">تحديث الرمز</button>
          </div>
        }
      </section>

      <section class="panel-glass">
        <h3>طلبات أعذار الغياب (تحديث تلقائي إلى EXCUSED)</h3>
        @for (e of excuses(); track e.excuse_id) {
          <div class="row-card">
            <div><strong>{{ e.student_name_ar }}</strong> ({{ e.course_code }}) — <span class="muted">{{ e.reason_ar }}</span></div>
            <div class="chips">
              <span class="pill neutral">{{ e.status }}</span>
              @if (e.status === 'PENDING') {
                <button type="button" class="btn-primary btn-sm" (click)="decideExcuse(e.excuse_id, 'APPROVED')">قبول ومزامنة</button>
                <button type="button" class="btn-outline btn-sm" (click)="decideExcuse(e.excuse_id, 'REJECTED')">رفض</button>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد أعذار غياب بانتظار المراجعة.</p>
        }
      </section>
    } @else if (tab() === 'exams') {
      <section class="panel-glass">
        <h2>جدولة امتحان وتوزيع المقاعد والمراقبين آلياً</h2>
        <form class="inline-form" (submit)="createExam($event)">
          <input type="text" [value]="exCourse()" (input)="exCourse.set($any($event.target).value)" placeholder="المقرر (CS102)" />
          <input type="date" [value]="exDate()" (input)="exDate.set($any($event.target).value)" />
          <input type="text" [value]="exRoom()" (input)="exRoom.set($any($event.target).value)" placeholder="القاعة (ITE-HALL-1)" />
          <button type="submit" class="btn-primary">إنشاء وتوزيع المقاعد</button>
        </form>
        @for (ex of exams(); track ex.examId) {
          <div class="row-card">
            <div><strong>{{ ex.courseCode }}</strong> — {{ ex.examDate }} · القاعة {{ ex.roomCode }} · المراقب: {{ ex.proctorNameAr }}</div>
            <span class="pill ok">موزّع: {{ ex.allocationsCount }} طالب</span>
          </div>
        }
      </section>

      <section class="panel-glass">
        <h3>إضافة ساعة مكتبية للطلاب</h3>
        <form class="inline-form" (submit)="addOfficeHour($event)">
          <input type="text" [value]="ohDay()" (input)="ohDay.set($any($event.target).value)" placeholder="اليوم (الأربعاء)" />
          <input type="text" [value]="ohStart()" (input)="ohStart.set($any($event.target).value)" placeholder="من (11:00)" />
          <input type="text" [value]="ohEnd()" (input)="ohEnd.set($any($event.target).value)" placeholder="إلى (12:30)" />
          <button type="submit" class="btn-primary">إضافة موعد</button>
        </form>
      </section>
    } @else {
      <section class="panel-glass">
        <div class="head-row">
          <h2>لوحة الإنذار الأكاديمي المبكّر</h2>
          <button type="button" class="btn-primary btn-sm" (click)="runAlertScan()">تشغيل الفحص الآلي الآن</button>
        </div>
        @for (a of alerts(); track a.alert_id) {
          <div class="row-card">
            <div><strong>{{ a.student_name_ar }}</strong> — <span class="muted">{{ a.summary_ar }}</span></div>
            <div class="chips">
              <span class="pill neutral">{{ a.status }}</span>
              @if (a.status !== 'RESOLVED') {
                <button type="button" class="btn-outline btn-sm" (click)="resolveAlert(a.alert_id)">تمت المتابعة ✓</button>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">لا توجد إنذارات مبكّرة حالياً. اضغط «تشغيل الفحص الآلي الآن».</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .tabs, .chips, .inline-form { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
      .tab-btn { font-family: inherit; padding: 7px 13px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.18); background: rgba(255,255,255,0.5); color: #143326; font-weight: 600; cursor: pointer; font-size: 0.85rem; }
      .tab-btn.active { background: #143326; color: #f2ece1; border-color: transparent; }
      .banner { margin-bottom: 12px; padding: 10px 14px; border-radius: 12px; font-size: 0.9rem; }
      .banner-ok { background: rgba(20,51,38,0.14); color: #143326; }
      .banner-err { background: rgba(160,42,42,0.12); color: #7f1d1d; }
      .panel-glass { background: rgba(255,255,255,0.56); backdrop-filter: blur(14px); border: 1px solid rgba(20,51,38,0.14); border-radius: 16px; padding: 16px 18px; margin-bottom: 14px; }
      .head-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
      h2, h3 { margin: 0 0 8px; }
      .inline-form input, .inline-form select { flex: 1; min-width: 150px; padding: 8px 11px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.85); font-family: inherit; }
      .row-card, .card-block { padding: 10px 12px; border-radius: 11px; background: rgba(255,255,255,0.45); border: 1px solid rgba(20,51,38,0.1); margin-bottom: 8px; }
      .row-card { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .dept-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; margin-top: 8px; }
      .dept-item { display: flex; justify-content: space-between; align-items: center; padding: 6px 8px; border-radius: 8px; background: rgba(20,51,38,0.06); }
      .qr-card { margin-top: 10px; padding: 14px; border-radius: 12px; background: rgba(20,51,38,0.08); border: 1px solid rgba(20,51,38,0.22); display: grid; gap: 6px; text-align: center; }
      .big-token { font-size: 2rem; font-weight: 800; letter-spacing: 0.18em; color: #143326; }
      .muted { opacity: 0.75; font-size: 0.84rem; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 5px 11px; font-weight: 600; cursor: pointer; }
      .btn-sm { padding: 5px 10px; font-size: 0.82rem; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly tab = signal<MgmtHubTab>('notifications');
  readonly feedback = signal('');
  readonly isErr = signal(false);

  readonly ntfRole = signal('ACT-03');
  readonly ntfTitle = signal('');
  readonly ntfBody = signal('');
  readonly qrStudent = signal('demo-act-04');
  readonly qrTitle = signal('مصدّقة تخرج رسمية');
  readonly issuedQr = signal<any | null>(null);
  readonly clearances = signal<any[]>([]);
  readonly attCourse = signal('CS102');
  readonly attSection = signal('sec-cs102-a');
  readonly activeAtt = signal<any | null>(null);
  readonly excuses = signal<any[]>([]);
  readonly exCourse = signal('CS102');
  readonly exDate = signal('2027-01-20');
  readonly exRoom = signal('ITE-HALL-1');
  readonly exams = signal<any[]>([]);
  readonly ohDay = signal('الأربعاء');
  readonly ohStart = signal('11:00');
  readonly ohEnd = signal('12:30');
  readonly alerts = signal<any[]>([]);

  async ngOnInit(): Promise<void> {
    await this.switchTab('notifications');
  }

  async switchTab(next: MgmtHubTab) {
    this.tab.set(next);
    this.feedback.set('');
    try {
      if (next === 'clearance') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/verification/clearance/manage`));
        this.clearances.set(res.clearances);
      } else if (next === 'attendance') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/attendance/excuses/manage`));
        this.excuses.set(res.excuses);
      } else if (next === 'exams') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/campus-ops/exams`));
        this.exams.set(res.exams);
      } else if (next === 'alerts') {
        const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/campus-ops/early-alerts`));
        this.alerts.set(res.alerts);
      }
    } catch (err) { this.fail(err); }
  }

  async broadcast(e: Event) {
    e.preventDefault();
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/notifications/broadcast`, { targetRole: this.ntfRole(), titleAr: this.ntfTitle(), bodyAr: this.ntfBody(), category: 'ACADEMIC' }));
      this.ntfTitle.set(''); this.ntfBody.set(''); this.ok(`تم إرسال الإشعار إلى ${res.sentCount} مستخدم.`);
    } catch (err) { this.fail(err); }
  }
  async issueQr(e: Event) {
    e.preventDefault();
    try {
      const res = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/verification/issue`, { studentUserId: this.qrStudent(), docTitleAr: this.qrTitle() }));
      this.issuedQr.set(res); this.ok('تم إصدار رمز التحقق QR بنجاح.');
    } catch (err) { this.fail(err); }
  }
  async clearDept(studentUserId: string, department: string) {
    try {
      await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/verification/clearance/manage/${studentUserId}`, { department, status: 'CLEARED' }));
      const res: any = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/verification/clearance/manage`));
      this.clearances.set(res.clearances); this.ok('تم اعتماد براءة ذمة القسم.');
    } catch (err) { this.fail(err); }
  }
  async openAttSession(e: Event) {
    e.preventDefault();
    try {
      const res = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/attendance/sessions`, { courseCode: this.attCourse(), sectionId: this.attSection() }));
      this.activeAtt.set(res); this.ok('تم فتح جلسة الحضور بنجاح.');
    } catch (err) { this.fail(err); }
  }
  async refreshAttToken(sessionId: string) {
    const res = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/attendance/sessions/${sessionId}/token`));
    this.activeAtt.set(res);
  }
  async decideExcuse(excuseId: string, decision: 'APPROVED' | 'REJECTED') {
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/attendance/excuses/${excuseId}/decide`, { decision }));
      this.excuses.set(res.excuses); this.ok('تم تحديث حالة عذر الغياب.');
    } catch (err) { this.fail(err); }
  }
  async createExam(e: Event) {
    e.preventDefault();
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/campus-ops/exams`, { courseCode: this.exCourse(), examDate: this.exDate(), roomCode: this.exRoom() }));
      this.exams.set(res.exams); this.ok('تمت جدولة الامتحان وتوزيع المقاعد والمراقبين آلياً.');
    } catch (err) { this.fail(err); }
  }
  async addOfficeHour(e: Event) {
    e.preventDefault();
    try {
      await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/campus-ops/office-hours`, { dayOfWeek: this.ohDay(), startTime: this.ohStart(), endTime: this.ohEnd(), locationAr: 'مكتب المدرّس — الطابق 2', maxStudents: 3 }));
      this.ok('تمت إضافة الساعة المكتبية بنجاح.');
    } catch (err) { this.fail(err); }
  }
  async runAlertScan() {
    try {
      const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/campus-ops/early-alerts/run`, {}));
      this.alerts.set(res.alerts); this.ok(`اكتمل الفحص الآلي (إنذارات جديدة: ${res.createdCount}).`);
    } catch (err) { this.fail(err); }
  }
  async resolveAlert(alertId: string) {
    const res: any = await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/campus-ops/early-alerts/${alertId}/status`, { status: 'RESOLVED' }));
    this.alerts.set(res.alerts); this.ok('تم إغلاق متابعة الإنذار.');
  }

  private ok(msg: string) { this.isErr.set(false); this.feedback.set(msg); }
  private fail(err: unknown) {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : 'تعذّر إتمام العملية.');
  }
}
