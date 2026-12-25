export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_DIGITAL_REVIEW'
  | 'RETURNED_FOR_CORRECTION'
  | 'AWAITING_ORIGINALS'
  | 'ORIGINALS_VERIFIED_PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED';

export type DigitalDocStatus = 'NOT_UPLOADED' | 'UPLOADED' | 'ACCEPTED' | 'REJECTED_MISSING';
export type OriginalDocStatus =
  | 'NOT_REQUIRED'
  | 'PENDING_DELIVERY'
  | 'RECEIVED_VERIFIED'
  | 'RECEIVED_MISMATCHED'
  | 'MISSING';

export const APPLICATION_STATUS_AR: Record<ApplicationStatus, string> = {
  DRAFT: 'مسودة',
  SUBMITTED: 'مُرسل للمراجعة الأولية',
  UNDER_DIGITAL_REVIEW: 'قيد المراجعة الإلكترونية',
  RETURNED_FOR_CORRECTION: 'مُعاد لاستكمال النواقص',
  AWAITING_ORIGINALS: 'بانتظار تسليم الأصول الورقية',
  ORIGINALS_VERIFIED_PENDING_APPROVAL: 'الأصول مطابقة — بانتظار الاعتماد النهائي',
  APPROVED: 'معتمد ومفعّل',
  REJECTED: 'مرفوض',
};

export interface CentralReferralDoc {
  referral_id: string;
  referral_no: string;
  academic_year: string;
  full_name_ar: string;
  admission_category: string;
  national_id_masked: string;
  status: 'ELIGIBLE' | 'CLAIMED' | 'ENROLLED' | 'CANCELLED';
}

export interface ServiceRequestDoc {
  request_id: string;
  request_no: string;
  request_type: 'ADMISSION';
  requester_user_id: string;
  status: string;
  is_reply_open: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface AdmissionApplicationDoc {
  application_id: string;
  request_id: string;
  request_no: string;
  referral_id: string;
  applicant_user_id: string;
  applicant_name_ar: string;
  status: ApplicationStatus;
  university_no: string | null;
  approved_by_user_id: string | null;
  approved_by_name_ar: string | null;
  approved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface ApplicationDocItemDoc {
  app_doc_item_id: string;
  application_id: string;
  doc_code: string;
  doc_title_ar: string;
  is_required: boolean;
  requires_physical_original: boolean;
  digital_status: DigitalDocStatus;
  original_status: OriginalDocStatus;
  file_name: string | null;
  file_size_kb: number | null;
  version_no: number;
  updated_after_review: boolean;
  rejection_reason: string | null;
  uploaded_at: Date | null;
}

export interface OriginalVerificationDoc {
  verification_id: string;
  application_id: string;
  app_doc_item_id: string;
  doc_title_ar: string;
  status: 'RECEIVED_VERIFIED' | 'RECEIVED_MISMATCHED' | 'MISSING';
  receipt_no: string | null;
  notes: string | null;
  received_by_user_id: string;
  received_by_name_ar: string;
  verified_at: Date;
}

export interface VisibleReplyDoc {
  reply_id: string;
  request_id: string;
  sender_user_id: string;
  sender_name_ar: string;
  sender_role: string;
  body: string;
  requires_student_action: boolean;
  created_at: Date;
}

export interface InternalNoteDoc {
  note_id: string;
  request_id: string;
  author_user_id: string;
  author_name_ar: string;
  author_role: string;
  body: string;
  created_at: Date;
}

export interface AuditLogDoc {
  audit_id: string;
  actor_user_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  outcome: 'ALLOWED' | 'DENIED';
  details: string;
  created_at: Date;
}
