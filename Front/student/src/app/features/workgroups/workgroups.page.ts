import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface WorkgroupItem {
  workgroupId: string;
  sectionId: string;
  courseCode: string;
  titleAr: string;
  maxMembers: number;
  memberCount: number;
  canManage: boolean;
  isMember: boolean;
  members: { userId: string; displayNameAr: string; addedByRole: string }[];
  joinRequests: { joinRequestId: string; studentNameAr: string; status: string; noteAr: string | null }[];
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الوحدة S06–S07 · UC-15 / FR-044</span>
        <h1>مجموعات العمل والمشاريع</h1>
        <p>استعراض مجموعات العمل داخل الشُّعب، إرسال طلبات الانضمام، ومتابعة قرارات المدرّس أو المنسّق المخول.</p>
      </div>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (loading()) {
      <div class="panel-glass">جارٍ تحميل مجموعات العمل…</div>
    } @else {
      <div class="grid">
        @for (g of groups(); track g.workgroupId) {
          <article class="panel-glass">
            <div class="head-row">
              <div>
                <span class="code-ltr badge-code">{{ g.courseCode }}</span>
                <span class="muted">{{ g.sectionId }}</span>
                <h3>{{ g.titleAr }}</h3>
              </div>
              <span class="pill" [class.ok]="g.isMember" [class.neutral]="!g.isMember && g.memberCount < g.maxMembers" [class.warn]="g.memberCount >= g.maxMembers">
                {{ g.isMember ? 'أنت عضو' : g.memberCount + ' / ' + g.maxMembers + ' أعضاء' }}
              </span>
            </div>

            @if (g.members.length > 0) {
              <div class="sub-list">
                <strong>الأعضاء الحاليون:</strong>
                @for (m of g.members; track m.userId) {
                  <span class="chip">{{ m.displayNameAr }}</span>
                }
              </div>
            }

            @if (g.joinRequests.length > 0) {
              <div class="sub-list">
                @for (jr of g.joinRequests; track jr.joinRequestId) {
                  <span class="pill neutral">طلبك: {{ jr.status === 'PENDING' ? 'قيد الانتظار' : jr.status === 'APPROVED' ? 'مقبول' : 'مرفوض' }}</span>
                }
              </div>
            }

            @if (!g.isMember) {
              <button
                type="button"
                class="btn-primary"
                [disabled]="busy() || g.memberCount >= g.maxMembers"
                (click)="requestJoin(g.workgroupId)"
              >
                {{ g.memberCount >= g.maxMembers ? 'المجموعة مكتملة' : 'تقديم طلب انضمام' }}
              </button>
            }
          </article>
        } @empty {
          <div class="panel-glass">لا توجد مجموعات عمل مطروحة حالياً.</div>
        }
      </div>
    }
  `,
  styles: [
    `
      .banner { margin-bottom: 14px; padding: 11px 14px; border-radius: 12px; font-size: 0.9rem; }
      .banner-ok { background: rgba(20, 51, 38, 0.14); color: #143326; }
      .banner-err { background: rgba(160, 42, 42, 0.12); color: #7f1d1d; }
      .grid { display: grid; gap: 14px; }
      .panel-glass {
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(20, 51, 38, 0.14);
        border-radius: 16px;
        padding: 16px 18px;
      }
      .head-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
      h3 { margin: 6px 0 10px; font-size: 1.05rem; }
      .badge-code { padding: 2px 8px; border-radius: 8px; background: rgba(20, 51, 38, 0.12); color: #143326; font-size: 0.8rem; margin-inline-end: 8px; }
      .muted { opacity: 0.72; font-size: 0.84rem; }
      .sub-list { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 8px 0 12px; font-size: 0.86rem; }
      .chip { padding: 3px 9px; border-radius: 999px; background: rgba(20, 51, 38, 0.09); }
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
  readonly groups = signal<WorkgroupItem[]>([]);

  private headers(): HttpHeaders {
    let token: string | null = null;
    try { token = sessionStorage.getItem('portal_student_token'); } catch { token = null; }
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(this.http.get<{ groups: WorkgroupItem[] }>(`${environment.apiBaseUrl}/workgroups`, { headers: this.headers() }));
      this.groups.set(res.groups);
    } catch (err) {
      this.showErr(err, 'تعذّر تحميل مجموعات العمل.');
    } finally {
      this.loading.set(false);
    }
  }

  async requestJoin(workgroupId: string): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<{ groups: WorkgroupItem[] }>(
          `${environment.apiBaseUrl}/workgroups/${workgroupId}/join-requests`,
          { noteAr: 'أرغب في الانضمام إلى هذه المجموعة.' },
          { headers: this.headers() },
        ),
      );
      this.groups.set(res.groups);
      this.isErr.set(false);
      this.feedback.set('تم إرسال طلب الانضمام إلى المجموعة بنجاح.');
    } catch (err) {
      this.showErr(err, 'تعذّر إرسال طلب الانضمام.');
    } finally {
      this.busy.set(false);
    }
  }

  private showErr(err: unknown, fallback: string): void {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : fallback);
  }
}
