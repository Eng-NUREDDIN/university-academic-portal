import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface PermissionDef {
  code: string;
  labelAr: string;
}

interface RoleDef {
  code: string;
  labelAr: string;
  defaultPermissions: string[];
}

interface StaffRow {
  userId: string;
  username: string;
  email: string;
  displayNameAr: string;
  departmentAr: string | null;
  role: string;
  roleLabelAr: string;
  accountStatus: 'ACTIVE' | 'SUSPENDED';
  permissions: string[];
  isSyntheticDemo: boolean;
}

interface MatrixResponse {
  permissionCatalog: PermissionDef[];
  roles: RoleDef[];
  canCreateAccounts: boolean;
  canManagePermissions: boolean;
  staff: StaffRow[];
  messageAr?: string;
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">الحوكمة وإدارة النظام · ACT-08 / تفويض الصلاحيات</span>
        <h1>حسابات الكادر وجدول الصلاحيات</h1>
        <p>إضافة حسابات الموظفين وأعضاء الهيئة التدريسية والعلمية، ومنح أو سحب الصلاحيات عبر جدول المربعات (Checkboxes).</p>
      </div>
    </div>

    @if (feedback()) {
      <div class="banner" [class.banner-err]="isErr()" [class.banner-ok]="!isErr()">{{ feedback() }}</div>
    }

    @if (loading()) {
      <div class="panel-glass">جارٍ تحميل بيانات الكادر وجدول الصلاحيات…</div>
    } @else if (accessError()) {
      <div class="panel-glass">
        <h3>وصول مقيد</h3>
        <p>{{ accessError() }}</p>
      </div>
    } @else if (matrix(); as m) {
      @if (m.canCreateAccounts) {
        <section class="panel-glass">
          <div class="section-head">
            <h2>إضافة حساب موظف أو عضو هيئة تدريسية / علمية</h2>
            <span class="muted">يمكنك أيضاً منح صلاحية إضافة الحسابات لأي موظف من الجدول أدناه</span>
          </div>

          <form class="create-grid" (submit)="createAccount($event)">
            <label>
              <span>الاسم الكامل بالعربية</span>
              <input type="text" required [value]="fullName()" (input)="fullName.set($any($event.target).value)" placeholder="مثال: د. سامر المصري" />
            </label>
            <label>
              <span>اسم المستخدم (إنجليزي)</span>
              <input type="text" required dir="ltr" [value]="username()" (input)="username.set($any($event.target).value)" placeholder="samer.masri" />
            </label>
            <label>
              <span>البريد الإلكتروني</span>
              <input type="email" required dir="ltr" [value]="email()" (input)="email.set($any($event.target).value)" placeholder="samer@ite.portal.local" />
            </label>
            <label>
              <span>القسم / المديرية</span>
              <input type="text" [value]="department()" (input)="department.set($any($event.target).value)" placeholder="هندسة البرمجيات / شؤون الطلاب" />
            </label>
            <label>
              <span>الدور الوظيفي</span>
              <select [value]="role()" (change)="role.set($any($event.target).value)">
                @for (r of m.roles; track r.code) {
                  <option [value]="r.code">{{ r.labelAr }} ({{ r.code }})</option>
                }
              </select>
            </label>
            <label>
              <span>كلمة المرور الأولية (8 أحرف+)</span>
              <input type="password" required minlength="8" dir="ltr" [value]="password()" (input)="password.set($any($event.target).value)" placeholder="••••••••" />
            </label>

            <div class="form-actions">
              <button type="submit" class="btn-primary" [disabled]="busy()">إضافة الحساب</button>
            </div>
          </form>
        </section>
      }

      <section class="panel-glass">
        <div class="section-head">
          <h2>جدول الصلاحيات (منح وسحب مباشر)</h2>
          <span class="muted">المربّع المؤشّر = صلاحية فعّالة حالياً يمكن سحبها · غير المؤشّر = صلاحية متاحة للمنح</span>
        </div>

        <div class="table-wrap">
          <table class="perm-table">
            <thead>
              <tr>
                <th>الاسم والدور</th>
                <th>الحالة</th>
                @for (p of m.permissionCatalog; track p.code) {
                  <th class="perm-col" [title]="p.code">
                    <span>{{ p.labelAr }}</span>
                    <small class="code-ltr">{{ p.code }}</small>
                  </th>
                }
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (s of m.staff; track s.userId) {
                <tr [class.row-suspended]="s.accountStatus === 'SUSPENDED'">
                  <td class="staff-cell">
                    <strong>{{ s.displayNameAr }}</strong>
                    <div class="muted">
                      {{ s.roleLabelAr }} · <span class="code-ltr">{{ s.username }}</span>
                      @if (s.departmentAr) {
                        · {{ s.departmentAr }}
                      }
                    </div>
                  </td>
                  <td class="center-cell">
                    <span class="pill" [class.ok]="s.accountStatus === 'ACTIVE'" [class.warn]="s.accountStatus === 'SUSPENDED'">
                      {{ s.accountStatus === 'ACTIVE' ? 'فعّال' : 'موقوف' }}
                    </span>
                  </td>

                  @for (p of m.permissionCatalog; track p.code) {
                    <td class="center-cell">
                      <input
                        type="checkbox"
                        class="perm-check"
                        [attr.aria-label]="p.labelAr + ' - ' + s.displayNameAr"
                        [checked]="hasDraftPerm(s.userId, p.code)"
                        [disabled]="!m.canManagePermissions || busy()"
                        (change)="toggleDraftPerm(s.userId, p.code, $any($event.target).checked)"
                      />
                    </td>
                  }

                  <td class="actions-cell">
                    @if (m.canManagePermissions) {
                      <button
                        type="button"
                        class="btn-primary btn-sm"
                        [disabled]="busy() || !isDirty(s)"
                        (click)="savePermissions(s.userId)"
                      >
                        حفظ
                      </button>
                    }
                    @if (m.canCreateAccounts) {
                      <button
                        type="button"
                        class="btn-outline btn-sm"
                        [disabled]="busy()"
                        (click)="toggleStatus(s)"
                      >
                        {{ s.accountStatus === 'ACTIVE' ? 'إيقاف' : 'تفعيل' }}
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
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
        padding: 18px 20px;
        margin-bottom: 16px;
      }
      .section-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
      .section-head h2 { margin: 0; font-size: 1.05rem; }
      .muted { opacity: 0.74; font-size: 0.82rem; }
      .create-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; align-items: end; }
      .create-grid label { display: grid; gap: 5px; font-size: 0.86rem; font-weight: 600; }
      .create-grid input, .create-grid select {
        padding: 8px 11px; border-radius: 10px; border: 1px solid rgba(20, 51, 38, 0.22);
        background: rgba(255, 255, 255, 0.82); font-family: inherit; font-size: 0.9rem;
      }
      .form-actions { display: flex; align-items: end; }
      .table-wrap { overflow-x: auto; }
      .perm-table { width: 100%; border-collapse: collapse; min-width: 920px; font-size: 0.85rem; }
      .perm-table th, .perm-table td {
        padding: 10px 8px;
        border-bottom: 1px solid rgba(20, 51, 38, 0.12);
        text-align: start;
        vertical-align: middle;
      }
      .perm-table thead th {
        background: rgba(20, 51, 38, 0.08);
        font-weight: 700;
        color: #143326;
      }
      .perm-col { text-align: center !important; min-width: 112px; font-size: 0.78rem; line-height: 1.3; }
      .perm-col small { display: block; opacity: 0.65; font-weight: 400; font-size: 0.68rem; margin-top: 2px; }
      .staff-cell { min-width: 220px; }
      .center-cell { text-align: center !important; }
      .perm-check { width: 18px; height: 18px; accent-color: #143326; cursor: pointer; }
      .actions-cell { display: flex; gap: 6px; justify-content: center; flex-wrap: nowrap; white-space: nowrap; }
      .row-suspended { opacity: 0.65; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 8px 16px; font-weight: 600; cursor: pointer; }
      .btn-outline { font-family: inherit; background: transparent; color: #143326; border: 1px solid rgba(20,51,38,0.28); border-radius: 10px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
      .btn-sm { padding: 5px 10px; font-size: 0.8rem; }
      button:disabled { opacity: 0.42; cursor: not-allowed; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly accessError = signal('');
  readonly feedback = signal('');
  readonly isErr = signal(false);
  readonly matrix = signal<MatrixResponse | null>(null);
  readonly draftPerms = signal<Record<string, string[]>>({});

  readonly fullName = signal('');
  readonly username = signal('');
  readonly email = signal('');
  readonly department = signal('');
  readonly role = signal('ACT-05');
  readonly password = signal('');

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  private syncDrafts(m: MatrixResponse): void {
    const map: Record<string, string[]> = {};
    for (const s of m.staff) {
      map[s.userId] = [...s.permissions];
    }
    this.draftPerms.set(map);
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.accessError.set('');
    try {
      const res = await firstValueFrom(this.http.get<MatrixResponse>(`${environment.apiBaseUrl}/admin/staff`));
      this.matrix.set(res);
      this.syncDrafts(res);
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 403) {
        this.accessError.set(err.error?.message ?? 'لا تملك صلاحية عرض جدول الصلاحيات.');
      } else {
        this.fail(err, 'تعذّر تحميل بيانات الكادر.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  hasDraftPerm(userId: string, code: string): boolean {
    return (this.draftPerms()[userId] ?? []).includes(code);
  }

  toggleDraftPerm(userId: string, code: string, checked: boolean): void {
    const current = { ...this.draftPerms() };
    const set = new Set(current[userId] ?? []);
    if (checked) set.add(code);
    else set.delete(code);
    current[userId] = [...set];
    this.draftPerms.set(current);
  }

  isDirty(s: StaffRow): boolean {
    const a = [...s.permissions].sort().join(',');
    const b = [...(this.draftPerms()[s.userId] ?? [])].sort().join(',');
    return a !== b;
  }

  async createAccount(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<MatrixResponse>(`${environment.apiBaseUrl}/admin/staff`, {
          displayNameAr: this.fullName(),
          username: this.username(),
          email: this.email(),
          departmentAr: this.department(),
          role: this.role(),
          password: this.password(),
        }),
      );
      this.matrix.set(res);
      this.syncDrafts(res);
      this.fullName.set('');
      this.username.set('');
      this.email.set('');
      this.department.set('');
      this.password.set('');
      this.ok(res.messageAr ?? 'تم إنشاء الحساب بنجاح.');
    } catch (err) {
      this.fail(err, 'تعذّر إنشاء الحساب.');
    } finally {
      this.busy.set(false);
    }
  }

  async savePermissions(userId: string): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      const permissions = this.draftPerms()[userId] ?? [];
      const res = await firstValueFrom(
        this.http.patch<MatrixResponse>(`${environment.apiBaseUrl}/admin/staff/${userId}/permissions`, { permissions }),
      );
      this.matrix.set(res);
      this.syncDrafts(res);
      this.ok(res.messageAr ?? 'تم تحديث الصلاحيات بنجاح.');
    } catch (err) {
      this.fail(err, 'تعذّر تحديث الصلاحيات.');
    } finally {
      this.busy.set(false);
    }
  }

  async toggleStatus(s: StaffRow): Promise<void> {
    const status = s.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.busy.set(true);
    this.feedback.set('');
    try {
      const res = await firstValueFrom(
        this.http.patch<MatrixResponse>(`${environment.apiBaseUrl}/admin/staff/${s.userId}/status`, { status }),
      );
      this.matrix.set(res);
      this.syncDrafts(res);
      this.ok(res.messageAr ?? 'تم تحديث حالة الحساب.');
    } catch (err) {
      this.fail(err, 'تعذّر تغيير حالة الحساب.');
    } finally {
      this.busy.set(false);
    }
  }

  private ok(msg: string): void {
    this.isErr.set(false);
    this.feedback.set(msg);
  }

  private fail(err: unknown, fallback: string): void {
    this.isErr.set(true);
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : fallback);
  }
}
