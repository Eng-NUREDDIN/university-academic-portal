export interface WorkgroupMember {
  user_id: string;
  display_name_ar: string;
  added_by_user_id: string;
  added_by_role: string;
  joined_at: Date;
}

export interface WorkgroupDoc {
  workgroup_id: string;
  section_id: string;
  course_code: string;
  title_ar: string;
  max_members: number;
  coordinator_user_id: string | null;
  created_by_user_id: string;
  members: WorkgroupMember[];
  created_at: Date;
}

export interface WorkgroupJoinRequestDoc {
  join_request_id: string;
  workgroup_id: string;
  student_user_id: string;
  student_name_ar: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  note_ar: string | null;
  decided_by_user_id: string | null;
  decided_at: Date | null;
  created_at: Date;
}
