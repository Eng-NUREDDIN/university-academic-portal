export const STUDENT_PORTAL_ROLES = ['ACT-02', 'ACT-03', 'ACT-04'] as const;
export const MANAGEMENT_PORTAL_ROLES = ['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'] as const;

export type StudentRole = (typeof STUDENT_PORTAL_ROLES)[number];
export type ManagementRole = (typeof MANAGEMENT_PORTAL_ROLES)[number];
export type ActorRole = StudentRole | ManagementRole;
export type PortalType = 'student' | 'management';

export const ALL_PERMISSIONS = [
  'MANAGE_STAFF_ACCOUNTS',
  'MANAGE_PERMISSIONS',
  'REVIEW_APPLICATIONS',
  'APPROVE_FINAL_DECISIONS',
  'MANAGE_ACADEMIC_OFFERINGS',
  'MANAGE_GRADES_DRAFT',
  'STAFF_CHAT',
] as const;

export type PermissionCode = (typeof ALL_PERMISSIONS)[number];

export const PERMISSION_LABELS_AR: Record<PermissionCode, string> = {
  MANAGE_STAFF_ACCOUNTS: 'إضافة حسابات الموظفين والكادر التعليمي',
  MANAGE_PERMISSIONS: 'منح وسحب الصلاحيات',
  REVIEW_APPLICATIONS: 'مراجعة طلبات القيد والأصول',
  APPROVE_FINAL_DECISIONS: 'الاعتماد النهائي',
  MANAGE_ACADEMIC_OFFERINGS: 'إدارة الشُّعب والسعات والنوافذ',
  MANAGE_GRADES_DRAFT: 'رصد العلامات وإدارة المجموعات',
  STAFF_CHAT: 'المراسلات الداخلية (الكادر والموظفين)',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<ActorRole, PermissionCode[]> = {
  'ACT-02': [],
  'ACT-03': [],
  'ACT-04': [],
  'ACT-05': ['MANAGE_GRADES_DRAFT', 'STAFF_CHAT'],
  'ACT-06': ['REVIEW_APPLICATIONS', 'STAFF_CHAT'],
  'ACT-07': ['REVIEW_APPLICATIONS', 'APPROVE_FINAL_DECISIONS', 'MANAGE_ACADEMIC_OFFERINGS', 'STAFF_CHAT'],
  'ACT-08': ['MANAGE_STAFF_ACCOUNTS', 'MANAGE_PERMISSIONS', 'MANAGE_ACADEMIC_OFFERINGS', 'STAFF_CHAT'],
};

export function resolveEffectivePermissions(user: {
  primary_actor_role: ActorRole;
  permissions?: PermissionCode[];
}): PermissionCode[] {
  if (!isRoleAllowedForPortal(user.primary_actor_role, 'management')) {
    return [];
  }
  if (Array.isArray(user.permissions)) {
    return user.permissions.filter((p): p is PermissionCode => (ALL_PERMISSIONS as readonly string[]).includes(p));
  }
  return [...DEFAULT_ROLE_PERMISSIONS[user.primary_actor_role]];
}

export const ROLE_LABELS_AR: Record<ActorRole, string> = {
  'ACT-02': 'طالب مستجد',
  'ACT-03': 'طالب حالي',
  'ACT-04': 'خريج',
  'ACT-05': 'مدرّس / عضو هيئة تدريسية',
  'ACT-06': 'موظف مراجع',
  'ACT-07': 'معتمد نهائي',
  'ACT-08': 'مسؤول الحوكمة وإدارة النظام',
};

export interface UserAccountDoc {
  user_id: string;
  username: string;
  email: string;
  display_name_ar: string;
  department_ar?: string | null;
  primary_actor_role: ActorRole;
  permissions?: PermissionCode[];
  password_hash: string;
  account_status: 'ACTIVE' | 'SUSPENDED';
  session_version: number;
  is_synthetic_demo: boolean;
  created_at: Date;
}

export interface AuthSessionDoc {
  session_id: string;
  user_id: string;
  portal: PortalType;
  token_hash: string;
  issued_session_version: number;
  created_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface PublicUser {
  userId: string;
  username: string;
  email: string;
  displayNameAr: string;
  departmentAr: string | null;
  role: ActorRole;
  roleLabelAr: string;
  permissions: PermissionCode[];
  portal: PortalType;
  isSyntheticDemo: boolean;
}

export function isRoleAllowedForPortal(role: ActorRole, portal: PortalType): boolean {
  if (portal === 'student') {
    return (STUDENT_PORTAL_ROLES as readonly string[]).includes(role);
  }
  return (MANAGEMENT_PORTAL_ROLES as readonly string[]).includes(role);
}
