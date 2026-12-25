import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicUser } from '../../auth/domain/auth.types.js';
import { DOCUMENT_CATALOG } from '../domain/documents.types.js';
import { DocumentsRepository } from '../infrastructure/documents.repository.js';

@Injectable()
export class DocumentsService {
  constructor(private readonly repo: DocumentsRepository) {}

  async getMyDocuments(user: PublicUser) {
    if (!['ACT-03', 'ACT-04'].includes(user.role)) {
      throw new ForbiddenException('طلبات الوثائق الرسمية متاحة للطالب الحالي (ACT-03) أو الخريج (ACT-04) فقط.');
    }
    const requests = await this.repo.listByRequester(user.userId);
    const catalog = DOCUMENT_CATALOG.map((item) => ({
      ...item,
      eligible: (item.allowedRoles as string[]).includes(user.role),
    }));

    return {
      catalog,
      requests: requests.map((r) => ({
        docRequestId: r.doc_request_id,
        requestNo: r.request_no,
        docTypeCode: r.doc_type_code,
        docTitleAr: r.doc_title_ar,
        deliveryMode: r.delivery_mode,
        requiredApproverRole: r.required_approver_role,
        purposeAr: r.purpose_ar,
        status: r.status,
        rejectionReasonAr: r.rejection_reason_ar,
        pickupReceiptNo: r.pickup_receipt_no,
        createdAt: r.created_at,
      })),
    };
  }

  async createRequest(user: PublicUser, body: { docTypeCode?: unknown; purposeAr?: unknown }) {
    if (!['ACT-03', 'ACT-04'].includes(user.role)) {
      throw new ForbiddenException('تقديم طلب وثيقة متاح للطالب الحالي أو الخريج فقط.');
    }
    const docTypeCode = typeof body.docTypeCode === 'string' ? body.docTypeCode.trim() : '';
    const purposeAr = typeof body.purposeAr === 'string' ? body.purposeAr.trim() : '';
    if (!docTypeCode || purposeAr.length < 3) {
      throw new BadRequestException('نوع الوثيقة وسبب الطلب مطلوبان.');
    }

    const def = DOCUMENT_CATALOG.find((c) => c.docTypeCode === docTypeCode);
    if (!def) throw new NotFoundException('نوع الوثيقة غير موجود في الكتالوج.');
    if (!(def.allowedRoles as string[]).includes(user.role)) {
      throw new ForbiddenException(
        `هذه الوثيقة (${def.titleAr}) غير متاحة لدورك الحالي (${user.role}) وفق سياسة فصل وثائق الطالب والخريج.`,
      );
    }

    const now = new Date();
    const requestId = `req-doc-${randomUUID().slice(0, 8)}`;
    const requestNo = `DOC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const docRequestId = `dreq-${randomUUID().slice(0, 8)}`;

    await this.repo.insertServiceRequest({
      request_id: requestId,
      request_no: requestNo,
      request_type: 'DOCUMENT',
      requester_user_id: user.userId,
      status: 'SUBMITTED',
      is_reply_open: true,
      created_at: now,
      updated_at: now,
    });

    await this.repo.insertDocumentRequest({
      doc_request_id: docRequestId,
      request_id: requestId,
      request_no: requestNo,
      requester_user_id: user.userId,
      requester_name_ar: user.displayNameAr,
      requester_role: user.role,
      doc_type_code: def.docTypeCode,
      doc_title_ar: def.titleAr,
      delivery_mode: def.deliveryMode,
      required_approver_role: def.requiredApproverRole,
      purpose_ar: purposeAr,
      status: 'SUBMITTED',
      rejection_reason_ar: null,
      pickup_receipt_no: null,
      decided_by_user_id: null,
      created_at: now,
      updated_at: now,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'DOCUMENT_REQUEST_SUBMITTED',
      entity_type: 'document_requests',
      entity_id: docRequestId,
      outcome: 'ALLOWED',
      summary_ar: `طلب وثيقة ${def.titleAr} (${requestNo}).`,
      created_at: now,
    });

    return { docRequestId, requestNo, ...(await this.getMyDocuments(user)) };
  }

  async listQueue(user: PublicUser) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('قائمة طلبات الوثائق محصورة بموظفي الإدارة المخولين.');
    }
    const items = await this.repo.listAll();
    return {
      requests: items.map((r) => ({
        docRequestId: r.doc_request_id,
        requestNo: r.request_no,
        requesterNameAr: r.requester_name_ar,
        requesterRole: r.requester_role,
        docTypeCode: r.doc_type_code,
        docTitleAr: r.doc_title_ar,
        deliveryMode: r.delivery_mode,
        requiredApproverRole: r.required_approver_role,
        purposeAr: r.purpose_ar,
        status: r.status,
        rejectionReasonAr: r.rejection_reason_ar,
        pickupReceiptNo: r.pickup_receipt_no,
        createdAt: r.created_at,
      })),
    };
  }

  async processRequest(
    user: PublicUser,
    docRequestId: string,
    body: { action?: unknown; reasonAr?: unknown; pickupReceiptNo?: unknown },
  ) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('معالجة طلبات الوثائق محصورة بموظفي الإدارة.');
    }
    const req = await this.repo.findById(docRequestId);
    if (!req) throw new NotFoundException('طلب الوثيقة غير موجود.');

    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const now = new Date();

    if (action === 'APPROVE') {
      if (req.required_approver_role === 'ACT-07' && user.role !== 'ACT-07') {
        await this.repo.appendAudit({
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'DOCUMENT_REQUEST_APPROVE_DENIED',
          entity_type: 'document_requests',
          entity_id: docRequestId,
          outcome: 'DENIED',
          summary_ar: `محاولة اعتماد ${req.doc_title_ar} دون صلاحية ACT-07.`,
          created_at: now,
        });
        throw new ForbiddenException(
          `اعتماد (${req.doc_title_ar}) يتطلب صلاحية المعتمد النهائي (ACT-07) حصراً.`,
        );
      }
      const nextStatus = req.delivery_mode === 'DIGITAL' ? 'APPROVED_DIGITAL' : 'AWAITING_PICKUP';
      await this.repo.updateDocumentRequest(docRequestId, {
        status: nextStatus,
        decided_by_user_id: user.userId,
        updated_at: now,
      });
      await this.repo.updateServiceRequestStatus(req.request_id, nextStatus, true);
    } else if (action === 'DELIVER') {
      if (req.status !== 'AWAITING_PICKUP' && req.status !== 'APPROVED_DIGITAL') {
        throw new ConflictException('يجب اعتماد الوثيقة قبل توثيق تسليمها.');
      }
      const receipt = typeof body.pickupReceiptNo === 'string' ? body.pickupReceiptNo.trim() : '';
      if (req.delivery_mode === 'PHYSICAL_STAMPED' && !receipt) {
        throw new BadRequestException('رقم إيصال الاستلام مطلوب للوثائق الورقية المختومة.');
      }
      await this.repo.updateDocumentRequest(docRequestId, {
        status: 'DELIVERED',
        pickup_receipt_no: receipt || 'DIGITAL-ISSUED',
        updated_at: now,
      });
      await this.repo.updateServiceRequestStatus(req.request_id, 'DELIVERED', false);
    } else if (action === 'REJECT') {
      if (req.required_approver_role === 'ACT-07' && user.role !== 'ACT-07') {
        await this.repo.appendAudit({
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'DOCUMENT_REQUEST_REJECT_DENIED',
          entity_type: 'document_requests',
          entity_id: docRequestId,
          outcome: 'DENIED',
          summary_ar: `محاولة رفض ${req.doc_title_ar} دون صلاحية ACT-07.`,
          created_at: now,
        });
        throw new ForbiddenException(
          `البتّ في (${req.doc_title_ar}) يتطلب صلاحية المعتمد النهائي (ACT-07) حصراً.`,
        );
      }
      const reason = typeof body.reasonAr === 'string' ? body.reasonAr.trim() : '';
      if (reason.length < 5) {
        throw new BadRequestException('سبب الرفض إلزامي (5 أحرف على الأقل).');
      }
      await this.repo.updateDocumentRequest(docRequestId, {
        status: 'REJECTED',
        rejection_reason_ar: reason,
        decided_by_user_id: user.userId,
        updated_at: now,
      });
      await this.repo.updateServiceRequestStatus(req.request_id, 'REJECTED', false);
    } else {
      throw new BadRequestException('الإجراء غير صالح (APPROVE / DELIVER / REJECT).');
    }

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: `DOCUMENT_REQUEST_${action}`,
      entity_type: 'document_requests',
      entity_id: docRequestId,
      outcome: 'ALLOWED',
      summary_ar: `إجراء ${action} على طلب الوثيقة ${req.request_no}.`,
      created_at: now,
    });

    return this.listQueue(user);
  }
}
