export type DocRequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED_DIGITAL'
  | 'AWAITING_PICKUP'
  | 'DELIVERED'
  | 'REJECTED';

export interface DocumentCatalogItem {
  docTypeCode: string;
  titleAr: string;
  allowedRoles: Array<'ACT-03' | 'ACT-04'>;
  deliveryMode: 'DIGITAL' | 'PHYSICAL_STAMPED';
  requiredApproverRole: 'ACT-06' | 'ACT-07';
}

export const DOCUMENT_CATALOG: DocumentCatalogItem[] = [
  {
    docTypeCode: 'ENROLLMENT_CERT',
    titleAr: 'وثيقة دوام جامعي',
    allowedRoles: ['ACT-03'],
    deliveryMode: 'DIGITAL',
    requiredApproverRole: 'ACT-06',
  },
  {
    docTypeCode: 'UNOFFICIAL_TRANSCRIPT',
    titleAr: 'كشف علامات غير رسمي (رقمي)',
    allowedRoles: ['ACT-03'],
    deliveryMode: 'DIGITAL',
    requiredApproverRole: 'ACT-06',
  },
  {
    docTypeCode: 'OFFICIAL_TRANSCRIPT',
    titleAr: 'كشف علامات نهائي مختوم',
    allowedRoles: ['ACT-03', 'ACT-04'],
    deliveryMode: 'PHYSICAL_STAMPED',
    requiredApproverRole: 'ACT-07',
  },
  {
    docTypeCode: 'GRADUATION_CERT',
    titleAr: 'مصدّقة تخرج رسمية',
    allowedRoles: ['ACT-04'],
    deliveryMode: 'PHYSICAL_STAMPED',
    requiredApproverRole: 'ACT-07',
  },
];

export interface DocumentRequestDoc {
  doc_request_id: string;
  request_id: string;
  request_no: string;
  requester_user_id: string;
  requester_name_ar: string;
  requester_role: string;
  doc_type_code: string;
  doc_title_ar: string;
  delivery_mode: 'DIGITAL' | 'PHYSICAL_STAMPED';
  required_approver_role: 'ACT-06' | 'ACT-07';
  purpose_ar: string;
  status: DocRequestStatus;
  rejection_reason_ar: string | null;
  pickup_receipt_no: string | null;
  decided_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}
