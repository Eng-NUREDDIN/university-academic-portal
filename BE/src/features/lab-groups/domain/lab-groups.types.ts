export type LabMemberStatus =
  | 'INVITED'
  | 'PENDING_JOIN'
  | 'JOINED'
  | 'DECLINED'
  | 'CANCELLED_AUTO'
  | 'LEFT'
  | 'REMOVED_BY_INSTRUCTOR'
  | 'LOCKED';

export type LabGroupStatus =
  | 'FORMING'
  | 'READY'
  | 'FULL'
  | 'UNDER_MINIMUM'
  | 'OVERRIDE_BY_INSTRUCTOR'
  | 'LOCKED';

export type ProjectProposalStatus =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'REVISION_REQUESTED'
  | 'REJECTED'
  | 'ACCEPTED';

export interface LabGroupConfigDoc {
  course_code: string;
  course_title_ar: string;
  has_lab: boolean;
  min_size: number;
  max_size: number;
  instructions_ar: string;
  join_deadline: Date;
  published: boolean;
  updated_by_user_id: string;
  updated_at: Date;
}

export interface LabGroupDoc {
  group_id: string;
  course_code: string;
  title_ar: string;
  leader_user_id: string | null;
  is_override: boolean;
  locked_by_instructor: boolean;
  project_title_ar: string | null;
  project_description_ar: string | null;
  project_status: ProjectProposalStatus;
  project_feedback_ar: string | null;
  project_reviewed_by: string | null;
  project_updated_at: Date | null;
  created_by_user_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface LabGroupMemberDoc {
  membership_id: string;
  group_id: string;
  course_code: string;
  student_user_id: string;
  student_name_ar: string;
  status: LabMemberStatus;
  invited_by_user_id: string | null;
  note_ar: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface LabTransferRequestDoc {
  transfer_id: string;
  course_code: string;
  student_user_id: string;
  student_name_ar: string;
  from_group_id: string | null;
  to_group_id: string;
  reason_ar: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decision_note_ar: string | null;
  decided_by_user_id: string | null;
  decided_at: Date | null;
  created_at: Date;
}

export function computeGroupStatus(
  group: LabGroupDoc,
  joinedCount: number,
  config: LabGroupConfigDoc,
  now = new Date(),
): LabGroupStatus {
  if (group.is_override) return 'OVERRIDE_BY_INSTRUCTOR';
  if (group.locked_by_instructor) return 'LOCKED';
  const deadlinePassed = now.getTime() > new Date(config.join_deadline).getTime();
  if (deadlinePassed) {
    return joinedCount < config.min_size ? 'UNDER_MINIMUM' : 'LOCKED';
  }
  if (joinedCount >= config.max_size) return 'FULL';
  if (joinedCount >= config.min_size) return 'READY';
  return 'FORMING';
}
