import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  MANAGEMENT_PORTAL_ROLES,
  PERMISSION_LABELS_AR,
  resolveEffectivePermissions,
  ROLE_LABELS_AR,
  type ManagementRole,
  type PermissionCode,
  type PublicUser,
} from '../../auth/domain/auth.types.js';
import { hashPassword } from '../../auth/infrastructure/password.js';
import { AdminRepository } from '../infrastructure/admin.repository.js';

@Injectable()
export class AdminService {
  constructor(private readonly repo: AdminRepository) {}

  private hasPermission(user: PublicUser, perm: PermissionCode): boolean {
    return user.permissions.includes(perm);
  }

  private assertCanViewMatrix(user: PublicUser): void {
    if (!this.hasPermission(user, 'MANAGE_STAFF_ACCOUNTS') && !this.hasPermission(user, 'MANAGE_PERMISSIONS')) {
      throw new ForbiddenException(
        'الوصول إلى إدارة حسابات الموظفين وجدول الصلاحيات يتطلب صلاحية MANAGE_STAFF_ACCOUNTS أو MANAGE_PERMISSIONS.',
      );
    }
  }

  async getStaffMatrix(user: PublicUser) {
    this.assertCanViewMatrix(user);
    const staff = await this.repo.listStaffUsers();

    return {
      permissionCatalog: ALL_PERMISSIONS.map((code) => ({
        code,
        labelAr: PERMISSION_LABELS_AR[code],
      })),
      roles: MANAGEMENT_PORTAL_ROLES.map((code) => ({
        code,
        labelAr: ROLE_LABELS_AR[code],
        defaultPermissions: DEFAULT_ROLE_PERMISSIONS[code],
      })),
      canCreateAccounts: this.hasPermission(user, 'MANAGE_STAFF_ACCOUNTS'),
      canManagePermissions: this.hasPermission(user, 'MANAGE_PERMISSIONS'),
      staff: staff.map((s) => ({
        userId: s.user_id,
        username: s.username,
        email: s.email,
        displayNameAr: s.display_name_ar,
        departmentAr: s.department_ar ?? null,
        role: s.primary_actor_role,
        roleLabelAr: ROLE_LABELS_AR[s.primary_actor_role],
        accountStatus: s.account_status,
        permissions: resolveEffectivePermissions(s),
        isSyntheticDemo: s.is_synthetic_demo,
        createdAt: s.created_at,
      })),
    };
  }

  async createStaffAccount(
    actor: PublicUser,
    body: {
      username?: unknown;
      email?: unknown;
      displayNameAr?: unknown;
      departmentAr?: unknown;
      password?: unknown;
      role?: unknown;
      permissions?: unknown;
    },
  ) {
    if (!this.hasPermission(actor, 'MANAGE_STAFF_ACCOUNTS')) {
      await this.repo.appendAudit({
        audit_id: `aud-${randomUUID().slice(0, 8)}`,
        actor_user_id: actor.userId,
        actor_role: actor.role,
        action: 'STAFF_ACCOUNT_CREATE_DENIED',
        entity_type: 'user_accounts',
        entity_id: 'new',
        outcome: 'DENIED',
        summary_ar: 'محاولة إنشاء حساب كادر دون صلاحية MANAGE_STAFF_ACCOUNTS.',
        created_at: new Date(),
      });
      throw new ForbiddenException('لا تملك صلاحية إضافة حسابات الموظفين والكادر التعليمي.');
    }

    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const displayNameAr = typeof body.displayNameAr === 'string' ? body.displayNameAr.trim() : '';
    const departmentAr =
      typeof body.departmentAr === 'string' && body.departmentAr.trim() ? body.departmentAr.trim() : null;
    const password = typeof body.password === 'string' ? body.password : '';
    const role = (MANAGEMENT_PORTAL_ROLES as readonly string[]).includes(String(body.role))
      ? (String(body.role) as ManagementRole)
      : null;

    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      throw new BadRequestException('اسم المستخدم غير صالح (أحرف إنجليزية صغيرة/أرقام/نقطة، 3–40 حرفاً).');
    }
    if (!email.includes('@') || email.length < 5) {
      throw new BadRequestException('البريد الإلكتروني غير صالح.');
    }
    if (displayNameAr.length < 3) {
      throw new BadRequestException('الاسم الكامل بالعربية مطلوب.');
    }
    if (password.length < 8) {
      throw new BadRequestException('كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.');
    }
    if (!role) {
      throw new BadRequestException('الدور غير صالح؛ يجب اختيار دور موظف أو كادر تعليمي (ACT-05–ACT-08).');
    }

    const existing = await this.repo.findByUsernameOrEmail(username, email);
    if (existing) {
      throw new ConflictException('اسم المستخدم أو البريد الإلكتروني مستخدم مسبقاً.');
    }

    let permissions: PermissionCode[] = [...DEFAULT_ROLE_PERMISSIONS[role]];
    if (Array.isArray(body.permissions) && this.hasPermission(actor, 'MANAGE_PERMISSIONS')) {
      permissions = [...new Set(
        body.permissions.filter((p): p is PermissionCode => (ALL_PERMISSIONS as readonly string[]).includes(String(p))),
      )];
    }

    const now = new Date();
    const userId = `staff-${randomUUID().slice(0, 8)}`;
    await this.repo.insertUser({
      user_id: userId,
      username,
      email,
      display_name_ar: displayNameAr,
      department_ar: departmentAr,
      primary_actor_role: role,
      permissions,
      password_hash: hashPassword(password),
      account_status: 'ACTIVE',
      session_version: 1,
      is_synthetic_demo: false,
      created_at: now,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: actor.userId,
      actor_role: actor.role,
      action: 'STAFF_ACCOUNT_CREATED',
      entity_type: 'user_accounts',
      entity_id: userId,
      outcome: 'ALLOWED',
      summary_ar: `إنشاء حساب ${ROLE_LABELS_AR[role]}: ${displayNameAr} (${username}).`,
      created_at: now,
    });

    return {
      createdUserId: userId,
      messageAr: `تم إنشاء حساب ${displayNameAr} بنجاح.`,
      ...(await this.getStaffMatrix(actor)),
    };
  }

  async updatePermissions(
    actor: PublicUser,
    targetUserId: string,
    body: { permissions?: unknown },
  ) {
    if (!this.hasPermission(actor, 'MANAGE_PERMISSIONS')) {
      await this.repo.appendAudit({
        audit_id: `aud-${randomUUID().slice(0, 8)}`,
        actor_user_id: actor.userId,
        actor_role: actor.role,
        action: 'PERMISSIONS_UPDATE_DENIED',
        entity_type: 'user_accounts',
        entity_id: targetUserId,
        outcome: 'DENIED',
        summary_ar: 'محاولة تعديل الصلاحيات دون صلاحية MANAGE_PERMISSIONS.',
        created_at: new Date(),
      });
      throw new ForbiddenException('لا تملك صلاحية منح أو سحب الصلاحيات.');
    }

    const target = await this.repo.findUserById(targetUserId);
    if (!target || !(MANAGEMENT_PORTAL_ROLES as readonly string[]).includes(target.primary_actor_role)) {
      throw new NotFoundException('حساب الموظف أو عضو الهيئة التدريسية غير موجود.');
    }
    if (!Array.isArray(body.permissions)) {
      throw new BadRequestException('قائمة الصلاحيات غير صالحة.');
    }

    const nextPerms = [...new Set(
      body.permissions.filter((p): p is PermissionCode => (ALL_PERMISSIONS as readonly string[]).includes(String(p))),
    )];

    // Anti-lockout guard: prevent leaving zero active users with MANAGE_PERMISSIONS
    const currentPerms = resolveEffectivePermissions(target);
    if (currentPerms.includes('MANAGE_PERMISSIONS') && !nextPerms.includes('MANAGE_PERMISSIONS')) {
      const allStaff = await this.repo.listStaffUsers();
      const othersWithManage = allStaff.filter(
        (s) =>
          s.user_id !== targetUserId &&
          s.account_status === 'ACTIVE' &&
          resolveEffectivePermissions(s).includes('MANAGE_PERMISSIONS'),
      );
      if (othersWithManage.length === 0) {
        throw new ConflictException(
          'لا يمكن سحب صلاحية إدارة الصلاحيات من آخر حساب فعّال يمتلكها لتجنّب إغلاق لوحة التحكم.',
        );
      }
    }

    await this.repo.updateUserPermissions(targetUserId, nextPerms);
    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: actor.userId,
      actor_role: actor.role,
      action: 'STAFF_PERMISSIONS_UPDATED',
      entity_type: 'user_accounts',
      entity_id: targetUserId,
      outcome: 'ALLOWED',
      summary_ar: `تحديث صلاحيات ${target.display_name_ar} إلى [${nextPerms.join(', ')}].`,
      created_at: new Date(),
    });

    return {
      messageAr: `تم تحديث صلاحيات ${target.display_name_ar} بنجاح.`,
      ...(await this.getStaffMatrix(actor)),
    };
  }

  async updateAccountStatus(
    actor: PublicUser,
    targetUserId: string,
    body: { status?: unknown },
  ) {
    if (!this.hasPermission(actor, 'MANAGE_STAFF_ACCOUNTS')) {
      throw new ForbiddenException('تغيير حالة الحساب يتطلب صلاحية MANAGE_STAFF_ACCOUNTS.');
    }
    const status = body.status === 'ACTIVE' || body.status === 'SUSPENDED' ? body.status : null;
    if (!status) {
      throw new BadRequestException('الحالة غير صالحة (ACTIVE / SUSPENDED).');
    }
    if (actor.userId === targetUserId && status === 'SUSPENDED') {
      throw new ConflictException('لا يمكنك إيقاف حسابك الشخصي أثناء الجلسة.');
    }
    const target = await this.repo.findUserById(targetUserId);
    if (!target || !(MANAGEMENT_PORTAL_ROLES as readonly string[]).includes(target.primary_actor_role)) {
      throw new NotFoundException('الحساب غير موجود.');
    }

    await this.repo.updateUserStatus(targetUserId, status);
    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: actor.userId,
      actor_role: actor.role,
      action: status === 'ACTIVE' ? 'STAFF_ACCOUNT_ACTIVATED' : 'STAFF_ACCOUNT_SUSPENDED',
      entity_type: 'user_accounts',
      entity_id: targetUserId,
      outcome: 'ALLOWED',
      summary_ar: `${status === 'ACTIVE' ? 'تفعيل' : 'إيقاف'} حساب ${target.display_name_ar}.`,
      created_at: new Date(),
    });

    return {
      messageAr: `تم ${status === 'ACTIVE' ? 'تفعيل' : 'إيقاف'} حساب ${target.display_name_ar}.`,
      ...(await this.getStaffMatrix(actor)),
    };
  }
}
