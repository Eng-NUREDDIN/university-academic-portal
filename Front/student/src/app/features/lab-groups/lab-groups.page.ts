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
}

interface LabMember {
  membershipId: string;
  studentUserId: string;
  studentNameAr: string;
  status: string;
}

interface LabGroup {
  groupId: string;
  courseCode: string;
  titleAr: string;
  isOverride: boolean;
  status: string;
  joinedCount: number;
  projectTitleAr: string | null;
  projectDescriptionAr: string | null;
  projectStatus: string;
  projectFeedbackAr: string | null;
  canEditProject: boolean;
  isMember: boolean;
  isLeader: boolean;
  members: LabMember[];
}

interface WorkspacePayload {
  config: LabCourse;
  groups: LabGroup[];
  myInvites: { membershipId: string; groupId: string; groupTitleAr: string; status: string }[];
  studentsDirectory: { userId: string; username: string; displayNameAr: string; hasJoinedGroup: boolean }[];
  transfers: { transferId: string; toGroupId: string; reasonAr: string; status: string; decisionNoteAr: string | null }[];
}

const MEMBER_LABELS: Record<string, string> = {
  INVITED: 'مدعو (بانتظار ردك)',
  PENDING_JOIN: 'طلب انضمام (بانتظار المؤسس)',
  JOINED: 'تم الانضمام',
  DECLINED: 'مرفوض',
  CANCELLED_AUTO: 'أُلغي تلقائياً',
  LEFT: 'غادر',
  REMOVED_BY_INSTRUCTOR: 'أُزيل من المدرّس',
  LOCKED: 'مثبّت نهائياً',
};

const GROUP_LABELS: Record<string, string> = {
  FORMING: 'قيد التكوين',
  READY: 'صالح للتثبيت',
  FULL: 'مكتمل',
  UNDER_MINIMUM: 'دون الحد الأدنى',
  OVERRIDE_BY_INSTRUCTOR: 'غروب استثنائي (المدرّس)',
  LOCKED: 'مغلق ومثبّت',
};

const PROJECT_LABELS: Record<string, string> = {
  NOT_SUBMITTED: 'لم يُرسل بعد',
  SUBMITTED: 'بانتظار موافقة المدرّس',
  REVISION_REQUESTED: 'مطلوب تعديل',
  REJECTED: 'مرفوض',
  ACCEPTED: 'مقبول ومقفل ✓',
};

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">غروبات العملي والمشاريع</span>
        <h1>اختيار غروبات العملي ومقترحات المشاريع</h1>
        <p>أنشئ مجموعتك، ادعُ أصدقاءك في المادة نفسها، وقدّم عنوان المشروع ووصفه لاعتماد المدرّس.</p>
      </div>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (courses().length > 1) {
      <div class="tabs">
        @for (c of courses(); track c.courseCode) {
          <button type="button" class="tab-btn" [class.active]="selectedCourse() === c.courseCode" (click)="selectCourse(c.courseCode)">
            {{ c.courseCode }} — {{ c.courseTitleAr }}
          </button>
        }
      </div>
    }

    @if (ws(); as w) {
      <section class="panel-glass">
        <div class="head-row">
          <div>
            <h2>{{ w.config.courseCode }} — {{ w.config.courseTitleAr }}</h2>
            <p class="muted">{{ w.config.instructionsAr }}</p>
          </div>
          <div class="chips">
            <span class="pill neutral">العدد: {{ w.config.minSize }}–{{ w.config.maxSize }} طلاب</span>
            <span class="pill" [class.ok]="!w.config.deadlinePassed" [class.warn]="w.config.deadlinePassed">
              {{ w.config.deadlinePassed ? 'انتهت المهلة (مغلق للتعديل المباشر)' : 'المهلة مفتوحة حتى ' + formatDate(w.config.joinDeadline) }}
            </span>
          </div>
        </div>
      </section>

      @if (w.myInvites.length > 0) {
        <section class="panel-glass">
          <h3>دعواتك وطلباتك قيد الانتظار (قبول واحدة يُلغي الباقي تلقائياً)</h3>
          @for (inv of w.myInvites; track inv.membershipId) {
            <div class="row-card">
              <div>
                <strong>{{ inv.groupTitleAr }}</strong>
                <span class="muted"> · {{ memberLabel(inv.status) }}</span>
              </div>
              @if (inv.status === 'INVITED' && !w.config.deadlinePassed) {
                <div class="row-actions">
                  <button type="button" class="btn-primary" [disabled]="busy()" (click)="respond(inv.membershipId, 'ACCEPT')">قبول</button>
                  <button type="button" class="btn-outline" [disabled]="busy()" (click)="respond(inv.membershipId, 'DECLINE')">رفض</button>
                </div>
              }
            </div>
          }
        </section>
      }

      @if (!hasJoinedAny(w) && !w.config.deadlinePassed) {
        <section class="panel-glass">
          <h3>إنشاء غروب عملي جديد</h3>
          <form class="inline-form" (submit)="createGroup($event)">
            <input type="text" required [value]="newGroupTitle()" (input)="newGroupTitle.set($any($event.target).value)" placeholder="اسم المجموعة (مثال: فريق النخبة)" />
            <input type="text" [value]="newProjectTitle()" (input)="newProjectTitle.set($any($event.target).value)" placeholder="عنوان المشروع (اختياري ويمكن تعديله لاحقاً)" />
            <button type="submit" class="btn-primary" [disabled]="busy()">إنشاء المجموعة</button>
          </form>
        </section>
      }

      <div class="grid">
        @for (g of w.groups; track g.groupId) {
          <article class="panel-glass">
            <div class="head-row">
              <div>
                <h3>{{ g.titleAr }}</h3>
                <span class="muted">الأعضاء المنضمّون: {{ g.joinedCount }} / {{ w.config.maxSize }}</span>
              </div>
              <div class="chips">
                <span class="pill" [class.ok]="g.status === 'READY'" [class.warn]="g.status === 'UNDER_MINIMUM' || g.status === 'FULL'" [class.neutral]="g.status === 'FORMING' || g.status === 'LOCKED'">
                  {{ groupLabel(g.status) }}
                </span>
                <span class="pill" [class.ok]="g.projectStatus === 'ACCEPTED'" [class.warn]="g.projectStatus === 'REVISION_REQUESTED'" [class.neutral]="g.projectStatus === 'NOT_SUBMITTED' || g.projectStatus === 'SUBMITTED'">
                  المشروع: {{ projectLabel(g.projectStatus) }}
                </span>
              </div>
            </div>

            <div class="members-list">
              @for (m of g.members; track m.membershipId) {
                <div class="member-row">
                  <span>{{ m.studentNameAr }}</span>
                  <div class="row-actions">
                    <span class="pill neutral">{{ memberLabel(m.status) }}</span>
                    @if (g.isLeader && m.status === 'PENDING_JOIN' && !w.config.deadlinePassed) {
                      <button type="button" class="btn-primary btn-sm" [disabled]="busy()" (click)="respond(m.membershipId, 'ACCEPT')">قبول</button>
                      <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="respond(m.membershipId, 'DECLINE')">رفض</button>
                    }
                  </div>
                </div>
              }
            </div>

            @if (g.projectTitleAr || g.projectDescriptionAr || g.canEditProject) {
              <div class="proj-box">
                <strong>مقترح المشروع</strong>
                @if (g.projectFeedbackAr) {
                  <p class="feedback-note">ملاحظة المدرّس: {{ g.projectFeedbackAr }}</p>
                }
                @if (g.canEditProject && g.isMember) {
                  <div class="proj-form">
                    <input type="text" [value]="projDraftTitle(g)" (input)="setProjDraft(g.groupId, 'title', $any($event.target).value)" placeholder="عنوان المشروع…" />
                    <textarea rows="2" [value]="projDraftDesc(g)" (input)="setProjDraft(g.groupId, 'desc', $any($event.target).value)" placeholder="وصف مختصر للمشروع وأهدافه…"></textarea>
                    <div class="row-actions">
                      <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="saveProject(g, false)">حفظ كمسودة</button>
                      <button type="button" class="btn-primary btn-sm" [disabled]="busy()" (click)="saveProject(g, true)">إرسال للاعتماد</button>
                    </div>
                  </div>
                } @else {
                  <p style="margin:4px 0;"><strong>{{ g.projectTitleAr || 'لم يُحدّد عنوان بعد' }}</strong></p>
                  <p class="muted" style="margin:0;">{{ g.projectDescriptionAr || 'لا يوجد وصف.' }}</p>
                }
              </div>
            }

            <div class="group-footer">
              @if (g.isMember && !w.config.deadlinePassed) {
                <select #inviteSel class="mini-select">
                  <option value="">اختر صديقاً لدعوته…</option>
                  @for (s of w.studentsDirectory; track s.userId) {
                    <option [value]="s.userId">{{ s.displayNameAr }} ({{ s.username }})</option>
                  }
                </select>
                <button type="button" class="btn-outline btn-sm" [disabled]="busy() || !inviteSel.value" (click)="invite(g.groupId, inviteSel.value)">دعوة</button>
                <button type="button" class="btn-danger btn-sm" [disabled]="busy()" (click)="leave(g.groupId)">مغادرة الغروب</button>
              } @else if (!hasJoinedAny(w) && !w.config.deadlinePassed && g.joinedCount < w.config.maxSize) {
                <button type="button" class="btn-primary btn-sm" [disabled]="busy()" (click)="joinRequest(g.groupId)">طلب انضمام</button>
              } @else if (w.config.deadlinePassed && !g.isMember) {
                <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="requestTransfer(g.groupId)">
                  طلب نقل استثنائي من المدرّس
                </button>
              }
            </div>
          </article>
        } @empty {
          <div class="panel-glass muted">لا توجد غروبات عملي منشأة بعد في هذه المادة.</div>
        }
      </div>
    } @else if (!loading()) {
      <div class="panel-glass muted">لا توجد مواد عملي منشورة حالياً.</div>
    }
  `,
  styles: [
    `
      .banner { margin-bottom: 14px; padding: 11px 14px; border-radius: 12px; font-size: 0.9rem; }
      .banner-ok { background: rgba(20, 51, 38, 0.14); color: #143326; }
      .banner-err { background: rgba(160, 42, 42, 0.12); color: #7f1d1d; }
      .tabs, .chips, .row-actions, .group-footer { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
      .tabs { margin-bottom: 14px; }
      .tab-btn { font-family: inherit; padding: 7px 14px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.18); background: rgba(255,255,255,0.5); color: #143326; font-weight: 600; cursor: pointer; }
      .tab-btn.active { background: #143326; color: #f2ece1; border-color: transparent; }
      .panel-glass { background: rgba(255,255,255,0.56); backdrop-filter: blur(14px); border: 1px solid rgba(20,51,38,0.14); border-radius: 16px; padding: 16px 18px; margin-bottom: 14px; }
      .head-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
      h2, h3 { margin: 0 0 6px; }
      .grid { display: grid; gap: 14px; }
      .inline-form { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
      .inline-form input, .proj-form input, .proj-form textarea, .mini-select {
        padding: 8px 11px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22);
        background: rgba(255,255,255,0.85); font-family: inherit;
      }
      .inline-form input { flex: 1; min-width: 200px; }
      .members-list { display: grid; gap: 6px; margin: 10px 0; }
      .member-row, .row-card { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 10px; border-radius: 10px; background: rgba(255,255,255,0.45); border: 1px solid rgba(20,51,38,0.1); }
      .proj-box { margin: 10px 0; padding: 10px 12px; border-radius: 12px; background: rgba(20,51,38,0.05); border: 1px solid rgba(20,51,38,0.12); }
      .proj-form { display: grid; gap: 8px; margin-top: 8px; }
      .feedback-note { margin: 4px 0; font-size: 0.86rem; color: #7c3f00; font-weight: 600; }
      .group-footer { margin-top: 10px; }
      .muted { opacity: 0.75; font-size: 0.84rem; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 8px 14px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 7px 12px; font-weight: 600; cursor: pointer; }
      .btn-danger { font-family: inherit; background: transparent; color: #7f1d1d; border: 1px solid rgba(127,29,29,0.28); border-radius: 10px; padding: 7px 12px; font-weight: 600; cursor: pointer; }
      .btn-sm { padding: 5px 10px; font-size: 0.82rem; }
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
  readonly courses = signal<LabCourse[]>([]);
  readonly selectedCourse = signal('');
  readonly ws = signal<WorkspacePayload | null>(null);
  readonly newGroupTitle = signal('');
  readonly newProjectTitle = signal('');
  private readonly projDrafts = signal<Record<string, { title: string; desc: string }>>({});

  memberLabel = (s: string) => MEMBER_LABELS[s] ?? s;
  groupLabel = (s: string) => GROUP_LABELS[s] ?? s;
  projectLabel = (s: string) => PROJECT_LABELS[s] ?? s;
  hasJoinedAny = (w: WorkspacePayload) => w.groups.some((g) => g.isMember);

  formatDate(iso: string): string {
    try { return new Date(iso).toLocaleDateString('ar-SY'); } catch { return iso; }
  }

  projDraftTitle(g: LabGroup): string {
    return this.projDrafts()[g.groupId]?.title ?? g.projectTitleAr ?? '';
  }

  projDraftDesc(g: LabGroup): string {
    return this.projDrafts()[g.groupId]?.desc ?? g.projectDescriptionAr ?? '';
  }

  setProjDraft(groupId: string, field: 'title' | 'desc', value: string): void {
    const cur = { ...this.projDrafts() };
    const entry = cur[groupId] ?? { title: '', desc: '' };
    cur[groupId] = { ...entry, [field]: value };
    this.projDrafts.set(cur);
  }

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ courses: LabCourse[] }>(`${environment.apiBaseUrl}/lab-groups/courses`));
      this.courses.set(res.courses);
      if (res.courses[0]) {
        await this.selectCourse(res.courses[0].courseCode);
      }
    } catch (err) {
      this.fail(err);
    } finally {
      this.loading.set(false);
    }
  }

  async selectCourse(code: string): Promise<void> {
    this.selectedCourse.set(code);
    try {
      const data = await firstValueFrom(this.http.get<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/courses/${code}`));
      this.ws.set(data);
    } catch (err) {
      this.fail(err);
    }
  }

  async createGroup(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/courses/${this.selectedCourse()}/groups`, {
          titleAr: this.newGroupTitle(),
          projectTitleAr: this.newProjectTitle(),
        }),
      );
      this.ws.set(data);
      this.newGroupTitle.set('');
      this.newProjectTitle.set('');
      this.ok('تم إنشاء الغروب بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async invite(groupId: string, studentUserId: string): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/groups/${groupId}/invite`, { studentUserId }));
      this.ws.set(data);
      this.ok('تم إرسال الدعوة بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async joinRequest(groupId: string): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/groups/${groupId}/join-request`, {}));
      this.ws.set(data);
      this.ok('تم إرسال طلب الانضمام بنجاح.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async respond(membershipId: string, decision: 'ACCEPT' | 'DECLINE'): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload & { cancelledAutoCount?: number }>(`${environment.apiBaseUrl}/lab-groups/memberships/${membershipId}/respond`, { decision }),
      );
      this.ws.set(data);
      this.ok(
        decision === 'ACCEPT'
          ? `تم قبول الانضمام${data.cancelledAutoCount ? ` وإلغاء ${data.cancelledAutoCount} دعوة/طلب آخر تلقائياً` : ''}.`
          : 'تم تسجيل الرفض.',
      );
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async leave(groupId: string): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/groups/${groupId}/leave`, {}));
      this.ws.set(data);
      this.ok('تمت مغادرة المجموعة.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async saveProject(g: LabGroup, submit: boolean): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.put<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/groups/${g.groupId}/project`, {
          projectTitleAr: this.projDraftTitle(g),
          projectDescriptionAr: this.projDraftDesc(g),
          submit,
        }),
      );
      this.ws.set(data);
      this.ok(submit ? 'تم إرسال مقترح المشروع لمراجعة المدرّس.' : 'تم حفظ المسودة.');
    } catch (err) { this.fail(err); } finally { this.busy.set(false); }
  }

  async requestTransfer(toGroupId: string): Promise<void> {
    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<WorkspacePayload>(`${environment.apiBaseUrl}/lab-groups/courses/${this.selectedCourse()}/transfers`, {
          toGroupId,
          reasonAr: 'طلب نقل استثنائي بعد انتهاء المهلة للمراجعة من المدرّس.',
        }),
      );
      this.ws.set(data);
      this.ok('تم إرسال طلب النقل الاستثنائي إلى المدرّس.');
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
