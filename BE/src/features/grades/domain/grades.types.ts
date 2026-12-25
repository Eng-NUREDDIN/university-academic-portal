export type GradeStatus = 'DRAFT' | 'REVIEWED' | 'PUBLISHED';

export interface StudentGradeDoc {
  grade_id: string;
  term_id: string;
  course_code: string;
  course_title_ar: string;
  student_user_id: string;
  student_name_ar: string;
  numeric_score: number;
  letter_label: string;
  status: GradeStatus;
  entered_by_user_id: string;
  reviewed_by_user_id: string | null;
  published_by_user_id: string | null;
  published_at: Date | null;
  updated_at: Date;
}

export type ObjectionStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'UPHELD_ADJUSTED' | 'REJECTED';

export interface GradeObjectionDoc {
  objection_id: string;
  request_id: string;
  request_no: string;
  grade_id: string;
  course_code: string;
  course_title_ar: string;
  student_user_id: string;
  student_name_ar: string;
  original_score: number;
  adjusted_score: number | null;
  reason_ar: string;
  status: ObjectionStatus;
  decision_reason_ar: string | null;
  decided_by_user_id: string | null;
  decided_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export function computeLetterLabel(score: number): string {
  if (score >= 90) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 75) return 'B+';
  if (score >= 68) return 'B';
  if (score >= 60) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}
