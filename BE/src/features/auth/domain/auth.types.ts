export const STUDENT_PORTAL_ROLES = ['ACT-02', 'ACT-03', 'ACT-04'] as const;
export const MANAGEMENT_PORTAL_ROLES = ['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'] as const;

export type StudentRole = (typeof STUDENT_PORTAL_ROLES)[number];
export type ManagementRole = (typeof MANAGEMENT_PORTAL_ROLES)[number];
export type ActorRole = StudentRole | ManagementRole;
export type PortalType = 'student' | 'management';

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
  primary_actor_role: ActorRole;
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
  role: ActorRole;
  roleLabelAr: string;
  portal: PortalType;
  isSyntheticDemo: boolean;
}

export function isRoleAllowedForPortal(role: ActorRole, portal: PortalType): boolean {
  if (portal === 'student') {
    return (STUDENT_PORTAL_ROLES as readonly string[]).includes(role);
  }
  return (MANAGEMENT_PORTAL_ROLES as readonly string[]).includes(role);
}
