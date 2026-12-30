import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface LabCourse {
  courseCode: string;
  courseTitleAr: string;
  minSize: number;
  maxSize: number;
  instructionsAr: string;
  joinDeadline: string;
  deadlinePassed: boolean;
  published: boolean;
}

interface LabGroup {
  groupId: string;
  titleAr: string;
  isOverride: boolean;
  status: string;
  joinedCount: number;
  projectTitleAr: string | null;
  projectDescriptionAr: string | null;
  projectStatus: string;
  projectFeedbackAr: string | null;
  duplicateProjectTitle: boolean;
  members: { membershipId: string; studentNameAr: string; status: string }[];
}

interface WorkspacePayload {
  config: LabCourse;
  groups: LabGroup[];
  studentsDirectory: { userId: string; username: string; displayNameAr: string; hasJoinedGroup: boolean }[];
  unassignedStudents: { userId: string; username: string; displayNameAr: string }[];
  underMinimumGroups: LabGroup[];
  transfers: { transferId: string; studentNameAr: string; fromGroupId: string | null; toGroupId: string; reasonAr: string; status: string }[];
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">إدارة العملي والمشاريع · تحكم كامل وتجاوز يدوي</span>
        <h1>غروبات العملي واعتماد المشاريع</h1>
        <p>ضبط الحد الأدنى والأقصى والمهلة، إنشاء غروبات استثنائية بدون قيود، ومراجعة عناوين وأوصاف المشاريع.</p>
      </div>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (ws(); as w) {
      <section class="panel-glass">
        <h2>إعدادات مادة {{ w.config.courseCode }} — {{ w.config.courseTitleAr }}</h2>
        <form class="cfg-grid" (submit)="saveConfig($event)">
          <label><span>أقل عدد</span><input type="number" min="1" [value]="minSize()" (input)="minSize.set(+$any($event.target).value)" /></label>
          <label><span>أقصى عدد</span><input type="number" min="1" [value]="maxSize()" (input)="maxSize.set(+$any($event.target).value)" /></label>
          <label><span>نهاية المهلة</span><input type="date" [value]="deadline()" (input)="deadline.set($any($event.target).value)" /></label>
          <label class="wide"><span>التعليمات للطلاب</span><input type="text" [value]="instructions()" (input)="instructions.set($any($event.target).value)" /></label>
          <button type="submit" class="btn-primary" [disabled]="busy()">حفظ ونشر</button>
        </form>
      </section>

      <section class="panel-glass">
        <h2>إنشاء غروب استثنائي يدوياً (بدون قيود سعة أو مهلة)</h2>
        <form class="cfg-grid" (submit)="createOverride($event)">
          <label><span>اسم الغروب الاستثنائي</span><input type="text" required [value]="ovTitle()" (input)="ovTitle.set($any($event.target).value)" placeholder="مثال: غروب استثنائي (طالب واحد)" /></label>
          <button type="submit" class="btn-primary" [disabled]="busy()">إنشاء غروب استثنائي</button>
        </form>
      </section>

      @if (w.unassignedStudents.length > 0 || w.underMinimumGroups.length > 0) {
        <section class="panel-glass alert-panel">
          <h3>تنبيهات المتابعة</h3>
          <p class="muted">طلاب بلا غروب: <strong>{{ w.unassignedStudents.length }}</strong> · غروبات دون الحد الأدنى: <strong>{{ w.underMinimumGroups.length }}</strong></p>
        </section>
      }

      @if (w.transfers.length > 0) {
        <section class="panel-glass">
          <h3>طلبات النقل الاستثنائي</h3>
          @for (t of w.transfers; track t.transferId) {
            <div class="row-card">
              <div><strong>{{ t.studentNameAr }}</strong> — <span class="muted">{{ t.reasonAr }}</span></div>
              <div class="row-actions">
                <span class="pill neutral">{{ t.status }}</span>
                @if (t.status === 'PENDING') {
                  <button type="button" class="btn-primary btn-sm" [disabled]="busy()" (click)="decideTransfer(t.transferId, 'APPROVED')">قبول النقل</button>
                  <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="decideTransfer(t.transferId, 'REJECTED')">رفض</button>
                }
              </div>
            </div>
          }
        </section>
      }

      <div class="grid">
        @for (g of w.groups; track g.groupId) {
          <article class="panel-glass">
            <div class="head-row">
              <div>
                <h3>{{ g.titleAr }} @if (g.isOverride) { <span class="pill warn">استثنائي</span> }</h3>
                <span class="muted">الحالة: {{ g.status }} · الأعضاء المنضمّون: {{ g.joinedCount }}</span>
              </div>
              <div class="row-actions">
                <select #assignSel class="mini-select">
                  <option value="">إضافة/نقل طالب يدوياً…</option>
                  @for (s of w.studentsDirectory; track s.userId) {
                    <option [value]="s.userId">{{ s.displayNameAr }}</option>
                  }
                </select>
                <button type="button" class="btn-outline btn-sm" [disabled]="busy() || !assignSel.value" (click)="overrideAssign(g.groupId, assignSel.value)">إسناد يدوي</button>
              </div>
            </div>

            <div class="proj-box">
              <div class="head-row">
                <strong>المشروع: {{ g.projectTitleAr || 'لم يُحدّد بعد' }}</strong>
                <div class="row-actions">
                  @if (g.duplicateProjectTitle) {
                    <span class="pill warn">تنبيه: عنوان مكرر</span>
                  }
                  <span class="pill neutral">{{ g.projectStatus }}</span>
                </div>
              </div>
              <p class="muted">{{ g.projectDescriptionAr || 'لا يوجد وصف بعد.' }}</p>
              <div class="row-actions">
                <button type="button" class="btn-primary btn-sm" [disabled]="busy() || g.projectStatus === 'ACCEPTED'" (click)="reviewProject(g.groupId, 'ACCEPTED')">قبول وقفل (Accept)</button>
                <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="reviewProject(g.groupId, 'REVISION_REQUESTED')">طلب تعديل</button>
                <button type="button" class="btn-danger btn-sm" [disabled]="busy()" (click)="reviewProject(g.groupId, 'REJECTED')">رفض</button>
                @if (g.projectStatus === 'ACCEPTED') {
                  <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="reviewProject(g.groupId, 'REOPEN')">إعادة فتح استثنائية</button>
                }
              </div>
            </div>
          </article>
        } @empty {
          <div class="panel-glass muted">لا توجد غروبات حالياً.</div>
        }
      </div>
    }
  `,
  styles: [
    `
      .banner { margin-bottom: 14px; padding: 11px 14px; border-radius: 12px; font-size: 0.9rem; }
      .banner-ok { background: rgba(20,51,38,0.14); color: #143326; }
      .banner-err { background: rgba(160,42,42,0.12); color: #7f1d1d; }
      .panel-glass { background: rgba(255,255,255,0.56); backdrop-filter: blur(14px); border: 1px solid rgba(20,51,38,0.14); border-radius: 16px; padding: 16px 18px; margin-bottom: 14px; }
      .alert-panel { border-color: rgba(160, 100, 20, 0.35); background: rgba(255, 248, 232, 0.72); }
      .cfg-grid { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; }
      .cfg-grid label { display: grid; gap: 4px; font-size: 0.84rem; font-weight: 600; }
      .cfg-grid .wide { flex: 1; min-width: 240px; }
      .cfg-grid input, .mini-select { padding: 7px 10px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.85); font-family: inherit; }
      .head-row, .row-actions, .row-card { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
      .grid { display: grid; gap: 14px; }
      .proj-box { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: rgba(20,51,38,0.05); border: 1px solid rgba(20,51,38,0.12); }
      .muted { opacity: 0.75; font-size: 0.84rem; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
      .btn-danger { font-family: inherit; background: transparent; color: #7f1d1d; border: 1px solid rgba(127,29,29,0.28); border-radius: 10px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
      .btn-sm { padding: 5px 10px; font-size: 0.82rem; }
      button:disabled { opacity: 0.45; cursor: not-allowed; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly isErr = signal(false);
  readonly courseCode = signal('CS102');
  readonly ws = signal<WorkspacePayload | null>(null);

  readonly minSize = signal(2);
  readonly maxSize = signal(4);
  readonly deadline = signal('');
  readonly instructions = signal('');
  readonly ovTitle = signal('');

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    try {
      const data = await firstValueFrom(this.http.get<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/courses/${this.courseCode()}`));
      this.sync(data);
    } catch (err) { this.fail(err); }
  }

  private sync(data: WorkspacePayload): void {
    this.ws.set(data);
    this.minSize.set(data.config.minSize);
    this.maxSize.set(data.config.maxSize);
    this.instructions.set(data.config.instructionsAr);
    this.deadline.set(new Date(data.config.joinDeadline).toISOString().slice(0, 10));
  }

  async saveConfig(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.put<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/courses/${this.courseCode()}/config`, {
          minSize: this.minSize(),
          maxSize: this.maxSize(),
          instructionsAr: this.instructions(),
          joinDeadline: `${this.deadline()}T23:59:59.000Z`,
          published: true,
        }),
      );
      this.sync(data);
      this.ok('تم حفظ ونشر إعدادات العملي بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async createOverride(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/courses/${this.courseCode()}/groups`, {
          titleAr: this.ovTitle(),
          isOverride: true,
        }),
      );
      this.sync(data);
      this.ovTitle.set('');
      this.ok('تم إنشاء الغروب الاستثنائي بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async overrideAssign(groupId: string, studentUserId: string): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/groups/${groupId}/override-assign`, { studentUserId }),
      );
      this.sync(data);
      this.ok('تم إسناد الطالب يدوياً بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async reviewProject(groupId: string, decision: string): Promise<void> {
    this.busy.set(true);
    try {
      const feedbackAr =
        decision === 'REVISION_REQUESTED'
          ? 'يرجى توضيح نطاق المشروع وأهدافه بدقة أكبر.'
          : decision === 'REJECTED'
            ? 'الفكرة غير مناسبة لمتطلبات العملي؛ يرجى اقتراح فكرة بديلة.'
            : decision === 'ACCEPTED'
              ? 'تم قبول المشروع واعتماده.'
              : 'إعادة فتح التعديل استثنائياً من المدرّس.';
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/groups/${groupId}/project/review`, { decision, feedbackAr }),
      );
      this.sync(data);
      this.ok('تم تحديث حالة مقترح المشروع.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async decideTransfer(transferId: string, decision: 'APPROVED' | 'REJECTED'): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/transfers/${transferId}/decide`, { decision }),
      );
      this.sync(data);
      this.ok('تم البتّ في طلب النقل الاستثنائي.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  private ok(msg: string): void {
    this.isErr.set(false);
    this.feedback.set(msg);
  }

  private fail(err: unknown): void {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : 'تعذّر تنفيذ العملية.');
  }
}
