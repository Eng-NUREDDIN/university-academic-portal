import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicUser } from '../../auth/domain/auth.types.js';
import {
  APPLICATION_STATUS_AR,
  type ApplicationDocItemDoc,
  type ApplicationStatus,
} from '../domain/admissions.types.js';
import { AdmissionsRepository } from '../infrastructure/admissions.repository.js';

@Injectable()
export class AdmissionsService {
  constructor(private readonly repo: AdmissionsRepository) {}

  private assertStudentViewer(user: PublicUser): void {
    if (!['ACT-02', 'ACT-03'].includes(user.role)) {
      throw new ForbiddenException('هذا المسار مخصص للطلاب فقط.');
    }
  }

  private assertStaffViewer(user: PublicUser): void {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('هذا المسار مخصص لموظفي القبول والمعتمدين.');
    }
  }

  private assertReviewer(user: PublicUser): void {
    if (user.role !== 'ACT-06') {
      throw new ForbiddenException('إجراء المراجعة وتوثيق الأصول محصور بالموظف المراجع (ACT-06).');
    }
  }

  private serializeItem(item: ApplicationDocItemDoc) {
    return {
      itemId: item.app_doc_item_id,
      docCode: item.doc_code,
      docTitleAr: item.doc_title_ar,
      isRequired: item.is_required,
      requiresPhysicalOriginal: item.requires_physical_original,
      digitalStatus: item.digital_status,
      originalStatus: item.original_status,
      fileName: item.file_name,
      fileSizeKb: item.file_size_kb,
      versionNo: item.version_no,
      updatedAfterReview: item.updated_after_review,
      rejectionReason: item.rejection_reason,
      uploadedAt: item.uploaded_at?.toISOString() ?? null,
    };
  }

  async getMyApplication(user: PublicUser) {
    this.assertStudentViewer(user);
    const app = await this.repo.findApplicationByUser(user.userId);
    if (!app) {
      return { application: null };
    }
    const [referral, request, items, visibleReplies] = await Promise.all([
      this.repo.findReferralById(app.referral_id),
      this.repo.findRequestById(app.request_id),
      this.repo.listDocItems(app.application_id),
      this.repo.listVisibleReplies(app.request_id),
    ]);

    // STRICT ISOLATION (UC-14): Never include request_internal_notes in student response!
    return {
      application: {
        applicationId: app.application_id,
        requestId: app.request_id,
        requestNo: app.request_no,
        status: app.status,
        statusLabelAr: APPLICATION_STATUS_AR[app.status],
        universityNo: app.university_no,
        approvedAt: app.approved_at?.toISOString() ?? null,
        isReplyOpen: request?.is_reply_open ?? false,
        referral: referral
          ? {
              referralNo: referral.referral_no,
              academicYear: referral.academic_year,
              admissionCategory: referral.admission_category,
              fullNameAr: referral.full_name_ar,
            }
          : null,
        items: items.map(i => this.serializeItem(i)),
        visibleReplies: visibleReplies.map(r => ({
          replyId: r.reply_id,
          senderNameAr: r.sender_name_ar,
          senderRole: r.sender_role,
          body: r.body,
          requiresStudentAction: r.requires_student_action,
          createdAt: r.created_at.toISOString(),
        })),
      },
    };
  }

  async uploadMyItem(
    user: PublicUser,
    itemId: string,
    input: { fileName?: unknown; fileSizeKb?: unknown },
  ) {
    this.assertStudentViewer(user);
    const app = await this.repo.findApplicationByUser(user.userId);
    if (!app) throw new NotFoundException('لا يوجد طلب قيد مرتبط بهذا الحساب.');
    if (!['DRAFT', 'RETURNED_FOR_CORRECTION'].includes(app.status)) {
      throw new ConflictException('لا يمكن رفع الوثائق في حالة الطلب الحالية.');
    }

    const item = await this.repo.findDocItem(app.application_id, itemId);
    if (!item) throw new NotFoundException('بند الوثيقة غير موجود.');
    if (item.digital_status === 'ACCEPTED') {
      throw new ConflictException('هذا البند مقبول مسبقاً ومغلق للحماية (FR-007).');
    }

    const fileName = typeof input.fileName === 'string' ? input.fileName.trim() : '';
    const fileSizeKb = Number(input.fileSizeKb ?? 240);
    if (!fileName || fileName.length > 160) {
      throw new BadRequestException('يرجى إدخال اسم ملف صالح.');
    }
    if (!/\.(pdf|png|jpg|jpeg)$/i.test(fileName)) {
      throw new BadRequestException('الصيغ المسموحة هي PDF أو PNG أو JPG فقط.');
    }
    if (!Number.isFinite(fileSizeKb) || fileSizeKb <= 0 || fileSizeKb > 10240) {
      throw new BadRequestException('حجم الملف يجب أن يكون بين 1 KB و10 MB.');
    }

    const wasRejected = item.digital_status === 'REJECTED_MISSING';
    const now = new Date();
    await this.repo.updateDocItem(item.app_doc_item_id, {
      digital_status: 'UPLOADED',
      file_name: fileName,
      file_size_kb: Math.round(fileSizeKb),
      version_no: item.version_no + 1,
      updated_after_review: wasRejected,
      rejection_reason: null,
      uploaded_at: now,
    });
    await this.repo.appendAudit({
      audit_id: randomUUID(),
      actor_user_id: user.userId,
      actor_role: user.role,
      action: wasRejected ? 'DOC_ITEM_REUPLOADED' : 'DOC_ITEM_UPLOADED',
      entity_type: 'ADMISSION_APPLICATION',
      entity_id: app.application_id,
      outcome: 'ALLOWED',
      details: `${item.doc_code} v${item.version_no + 1} (${fileName})`,
      created_at: now,
    });

    return this.getMyApplication(user);
  }

  async submitMyApplication(user: PublicUser) {
    this.assertStudentViewer(user);
    const app = await this.repo.findApplicationByUser(user.userId);
    if (!app) throw new NotFoundException('لا يوجد طلب قيد مرتبط بهذا الحساب.');
    if (!['DRAFT', 'RETURNED_FOR_CORRECTION'].includes(app.status)) {
      throw new ConflictException('الطلب مُرسل مسبقاً ولا يمكن إعادة إرساله حالياً.');
    }

    const items = await this.repo.listDocItems(app.application_id);
    const missing = items.filter(
      i => i.is_required && !['UPLOADED', 'ACCEPTED'].includes(i.digital_status),
    );
    if (missing.length > 0) {
      throw new BadRequestException(
        `يرجى استكمال رفع الوثائق المطلوبة قبل الإرسال: ${missing.map(m => m.doc_title_ar).join('، ')}.`,
      );
    }

    const now = new Date();
    await this.repo.updateApplication(app.application_id, { status: 'SUBMITTED', updated_at: now });
    await this.repo.updateServiceRequest(app.request_id, { status: 'SUBMITTED', updated_at: now });
    await this.repo.appendAudit({
      audit_id: randomUUID(),
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'APPLICATION_SUBMITTED',
      entity_type: 'ADMISSION_APPLICATION',
      entity_id: app.application_id,
      outcome: 'ALLOWED',
      details: `Status -> SUBMITTED`,
      created_at: now,
    });

    return this.getMyApplication(user);
  }

  async addMyVisibleReply(user: PublicUser, input: { body?: unknown }) {
    this.assertStudentViewer(user);
    const app = await this.repo.findApplicationByUser(user.userId);
    if (!app) throw new NotFoundException('لا يوجد طلب قيد مرتبط بهذا الحساب.');
    const req = await this.repo.findRequestById(app.request_id);
    if (!req || !req.is_reply_open) {
      throw new ConflictException('الطلب مغلق حالياً ولا يسمح بإضافة ردود جديدة.');
    }
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (body.length < 3 || body.length > 1000) {
      throw new BadRequestException('يرجى كتابة رد واضح (3 إلى 1000 حرف).');
    }

    await this.repo.insertVisibleReply({
      reply_id: randomUUID(),
      request_id: app.request_id,
      sender_user_id: user.userId,
      sender_name_ar: user.displayNameAr,
      sender_role: user.role,
      body,
      requires_student_action: false,
      created_at: new Date(),
    });
    return this.getMyApplication(user);
  }

  async listQueue(user: PublicUser) {
    this.assertStaffViewer(user);
    const apps = await this.repo.listApplications();
    const enriched = await Promise.all(
      apps.map(async app => {
        const items = await this.repo.listDocItems(app.application_id);
        const originalsRequired = items.filter(i => i.requires_physical_original).length;
        const originalsVerified = items.filter(
          i => i.requires_physical_original && i.original_status === 'RECEIVED_VERIFIED',
        ).length;
        return {
          applicationId: app.application_id,
          requestNo: app.request_no,
          applicantNameAr: app.applicant_name_ar,
          status: app.status,
          statusLabelAr: APPLICATION_STATUS_AR[app.status],
          universityNo: app.university_no,
          originalsRequired,
          originalsVerified,
          updatedAt: app.updated_at.toISOString(),
        };
      }),
    );
    return { items: enriched };
  }

  async getQueueDossier(user: PublicUser, applicationId: string) {
    this.assertStaffViewer(user);
    const app = await this.repo.findApplicationById(applicationId);
    if (!app) throw new NotFoundException('طلب القيد غير موجود.');

    const [referral, request, items, verifications, visibleReplies, internalNotes, auditLogs] =
      await Promise.all([
        this.repo.findReferralById(app.referral_id),
        this.repo.findRequestById(app.request_id),
        this.repo.listDocItems(app.application_id),
        this.repo.listVerifications(app.application_id),
        this.repo.listVisibleReplies(app.request_id),
        this.repo.listInternalNotes(app.request_id),
        this.repo.listAuditForApplication(app.application_id),
      ]);

    return {
      applicationId: app.application_id,
      requestId: app.request_id,
      requestNo: app.request_no,
      applicantNameAr: app.applicant_name_ar,
      status: app.status,
      statusLabelAr: APPLICATION_STATUS_AR[app.status],
      universityNo: app.university_no,
      approvedByNameAr: app.approved_by_name_ar,
      approvedAt: app.approved_at?.toISOString() ?? null,
      isReplyOpen: request?.is_reply_open ?? false,
      referral: referral
        ? {
            referralNo: referral.referral_no,
            academicYear: referral.academic_year,
            admissionCategory: referral.admission_category,
            nationalIdMasked: referral.national_id_masked,
          }
        : null,
      items: items.map(i => this.serializeItem(i)),
      verifications: verifications.map(v => ({
        verificationId: v.verification_id,
        itemId: v.app_doc_item_id,
        docTitleAr: v.doc_title_ar,
        status: v.status,
        receiptNo: v.receipt_no,
        notes: v.notes,
        receivedByNameAr: v.received_by_name_ar,
        verifiedAt: v.verified_at.toISOString(),
      })),
      visibleReplies: visibleReplies.map(r => ({
        replyId: r.reply_id,
        senderNameAr: r.sender_name_ar,
        senderRole: r.sender_role,
        body: r.body,
        requiresStudentAction: r.requires_student_action,
        createdAt: r.created_at.toISOString(),
      })),
      internalNotes: internalNotes.map(n => ({
        noteId: n.note_id,
        authorNameAr: n.author_name_ar,
        authorRole: n.author_role,
        body: n.body,
        createdAt: n.created_at.toISOString(),
      })),
      auditLogs: auditLogs.map(a => ({
        auditId: a.audit_id,
        actorRole: a.actor_role,
        action: a.action,
        outcome: a.outcome,
        details: a.details,
        createdAt: a.created_at.toISOString(),
      })),
    };
  }

  async reviewDigitalItem(
    user: PublicUser,
    applicationId: string,
    input: { itemId?: unknown; decision?: unknown; reason?: unknown },
  ) {
    this.assertReviewer(user);
    const app = await this.repo.findApplicationById(applicationId);
    if (!app) throw new NotFoundException('طلب القيد غير موجود.');
    if (!['SUBMITTED', 'UNDER_DIGITAL_REVIEW', 'RETURNED_FOR_CORRECTION'].includes(app.status)) {
      throw new ConflictException('حالة الطلب لا تسمح بالمراجعة الإلكترونية الأولية حالياً.');
    }

    const itemId = typeof input.itemId === 'string' ? input.itemId : '';
    const decision = input.decision === 'ACCEPTED' || input.decision === 'REJECTED_MISSING' ? input.decision : null;
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';

    if (!itemId || !decision) {
      throw new BadRequestException('يرجى تحديد البند وقرار المراجعة.');
    }
    if (decision === 'REJECTED_MISSING' && reason.length < 5) {
      throw new BadRequestException('يجب ذكر سبب واضح لإرجاع الوثيقة (5 أحرف على الأقل — FR-006).');
    }

    const item = await this.repo.findDocItem(applicationId, itemId);
    if (!item) throw new NotFoundException('بند الوثيقة غير موجود.');

    const now = new Date();
    await this.repo.updateDocItem(item.app_doc_item_id, {
      digital_status: decision,
      rejection_reason: decision === 'REJECTED_MISSING' ? reason : null,
      updated_after_review: false,
    });

    const items = await this.repo.listDocItems(applicationId);
    let nextStatus: ApplicationStatus = 'UNDER_DIGITAL_REVIEW';
    if (items.some(i => i.digital_status === 'REJECTED_MISSING')) {
      nextStatus = 'RETURNED_FOR_CORRECTION';
    } else if (items.every(i => !i.is_required || i.digital_status === 'ACCEPTED')) {
      nextStatus = 'AWAITING_ORIGINALS';
    }

    await this.repo.updateApplication(applicationId, { status: nextStatus, updated_at: now });
    await this.repo.updateServiceRequest(app.request_id, { status: nextStatus, updated_at: now });

    if (decision === 'REJECTED_MISSING') {
      await this.repo.insertVisibleReply({
        reply_id: randomUUID(),
        request_id: app.request_id,
        sender_user_id: user.userId,
        sender_name_ar: user.displayNameAr,
        sender_role: user.role,
        body: `تم إرجاع البند «${item.doc_title_ar}» للاستكمال: ${reason}`,
        requires_student_action: true,
        created_at: now,
      });
    } else if (nextStatus === 'AWAITING_ORIGINALS') {
      await this.repo.insertVisibleReply({
        reply_id: randomUUID(),
        request_id: app.request_id,
        sender_user_id: user.userId,
        sender_name_ar: user.displayNameAr,
        sender_role: user.role,
        body: 'اجتاز طلب القيد المراجعة الإلكترونية الأولية. يرجى تسليم الأصول الورقية المطلوبة في الكلية لتوثيق المطابقة قبل الاعتماد النهائي.',
        requires_student_action: true,
        created_at: now,
      });
    }

    await this.repo.appendAudit({
      audit_id: randomUUID(),
      actor_user_id: user.userId,
      actor_role: user.role,
      action: `DIGITAL_REVIEW_${decision}`,
      entity_type: 'ADMISSION_APPLICATION',
      entity_id: applicationId,
      outcome: 'ALLOWED',
      details: `${item.doc_code} -> ${decision} (App: ${nextStatus})`,
      created_at: now,
    });

    return this.getQueueDossier(user, applicationId);
  }

  async verifyOriginalItem(
    user: PublicUser,
    applicationId: string,
    input: { itemId?: unknown; status?: unknown; receiptNo?: unknown; notes?: unknown },
  ) {
    this.assertReviewer(user);
    const app = await this.repo.findApplicationById(applicationId);
    if (!app) throw new NotFoundException('طلب القيد غير موجود.');
    if (!['AWAITING_ORIGINALS', 'ORIGINALS_VERIFIED_PENDING_APPROVAL'].includes(app.status)) {
      throw new ConflictException('يجب اجتياز المراجعة الإلكترونية الأولية قبل توثيق الأصول الورقية.');
    }

    const itemId = typeof input.itemId === 'string' ? input.itemId : '';
    const status =
      input.status === 'RECEIVED_VERIFIED' ||
      input.status === 'RECEIVED_MISMATCHED' ||
      input.status === 'MISSING'
        ? input.status
        : null;
    const receiptNo = typeof input.receiptNo === 'string' ? input.receiptNo.trim() : '';
    const notes = typeof input.notes === 'string' ? input.notes.trim() : '';

    if (!itemId || !status) {
      throw new BadRequestException('يرجى تحديد الوثيقة وحالة الأصل الورقي.');
    }
    if (status === 'RECEIVED_VERIFIED' && !receiptNo) {
      throw new BadRequestException('يرجى إدخال رقم وصل الاستلام لتوثيق مطابقة الأصل.');
    }
    if (status !== 'RECEIVED_VERIFIED' && notes.length < 4) {
      throw new BadRequestException('يرجى توضيح سبب النقص أو عدم المطابقة.');
    }

    const item = await this.repo.findDocItem(applicationId, itemId);
    if (!item || !item.requires_physical_original) {
      throw new BadRequestException('هذا البند لا يتطلب تسليم أصل ورقي.');
    }

    const now = new Date();
    await this.repo.insertVerification({
      verification_id: randomUUID(),
      application_id: applicationId,
      app_doc_item_id: item.app_doc_item_id,
      doc_title_ar: item.doc_title_ar,
      status,
      receipt_no: receiptNo || null,
      notes: notes || null,
      received_by_user_id: user.userId,
      received_by_name_ar: user.displayNameAr,
      verified_at: now,
    });
    await this.repo.updateDocItem(item.app_doc_item_id, { original_status: status });

    const items = await this.repo.listDocItems(applicationId);
    const allVerified = items
      .filter(i => i.requires_physical_original)
      .every(i => i.original_status === 'RECEIVED_VERIFIED');
    const nextStatus: ApplicationStatus = allVerified
      ? 'ORIGINALS_VERIFIED_PENDING_APPROVAL'
      : 'AWAITING_ORIGINALS';

    await this.repo.updateApplication(applicationId, { status: nextStatus, updated_at: now });
    await this.repo.updateServiceRequest(app.request_id, { status: nextStatus, updated_at: now });

    if (status !== 'RECEIVED_VERIFIED') {
      await this.repo.insertVisibleReply({
        reply_id: randomUUID(),
        request_id: app.request_id,
        sender_user_id: user.userId,
        sender_name_ar: user.displayNameAr,
        sender_role: user.role,
        body: `ملاحظة حول الأصل الورقي «${item.doc_title_ar}»: ${notes}`,
        requires_student_action: true,
        created_at: now,
      });
    }

    await this.repo.appendAudit({
      audit_id: randomUUID(),
      actor_user_id: user.userId,
      actor_role: user.role,
      action: `ORIGINAL_DOC_${status}`,
      entity_type: 'ADMISSION_APPLICATION',
      entity_id: applicationId,
      outcome: 'ALLOWED',
      details: `${item.doc_code} receipt=${receiptNo || '-'} (App: ${nextStatus})`,
      created_at: now,
    });

    return this.getQueueDossier(user, applicationId);
  }

  async approveApplication(user: PublicUser, applicationId: string) {
    // STRICT SEPARATION OF DUTIES: Only ACT-07 Approver may approve enrollment!
    if (user.role !== 'ACT-07') {
      await this.repo.appendAudit({
        audit_id: randomUUID(),
        actor_user_id: user.userId,
        actor_role: user.role,
        action: 'APPLICATION_APPROVE_BLOCKED',
        entity_type: 'ADMISSION_APPLICATION',
        entity_id: applicationId,
        outcome: 'DENIED',
        details: `Role ${user.role} attempted final approval`,
        created_at: new Date(),
      });
      throw new ForbiddenException('الاعتماد النهائي للقيد محصور بصاحب الصلاحية (ACT-07) تطبيقاً لفصل المهام.');
    }

    const now = new Date();
    const result = await this.repo.withTransaction(async session => {
      const app = await this.repo.findApplicationById(applicationId, session);
      if (!app) throw new NotFoundException('طلب القيد غير موجود.');
      if (app.status === 'APPROVED') {
        throw new ConflictException('الطلب معتمد مسبقاً.');
      }

      // MANDATORY FR-008 GATE: Every required physical original MUST be RECEIVED_VERIFIED!
      const items = await this.repo.listDocItems(applicationId, session);
      const unverified = items.filter(
        i => i.requires_physical_original && i.original_status !== 'RECEIVED_VERIFIED',
      );
      if (unverified.length > 0) {
        return { blocked: unverified.map(i => i.doc_title_ar), app };
      }

      const universityNo = `ITE-2026-${app.request_no.slice(-4)}`;
      await this.repo.updateApplication(
        applicationId,
        {
          status: 'APPROVED',
          university_no: universityNo,
          approved_by_user_id: user.userId,
          approved_by_name_ar: user.displayNameAr,
          approved_at: now,
          updated_at: now,
        },
        session,
      );
      await this.repo.updateServiceRequest(
        app.request_id,
        { status: 'APPROVED', is_reply_open: false, updated_at: now },
        session,
      );
      await this.repo.markReferralEnrolled(app.referral_id, session);
      await this.repo.promoteStudentAccount(app.applicant_user_id, session);
      await this.repo.appendAudit(
        {
          audit_id: randomUUID(),
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'APPLICATION_APPROVED_ENROLLED',
          entity_type: 'ADMISSION_APPLICATION',
          entity_id: applicationId,
          outcome: 'ALLOWED',
          details: `Approved -> university_no=${universityNo}, promoted ACT-02 -> ACT-03`,
          created_at: now,
        },
        session,
      );
      return { blocked: null, app };
    });

    if (result.blocked) {
      await this.repo.appendAudit({
        audit_id: randomUUID(),
        actor_user_id: user.userId,
        actor_role: user.role,
        action: 'FR008_ORIGINALS_GATE_BLOCKED',
        entity_type: 'ADMISSION_APPLICATION',
        entity_id: applicationId,
        outcome: 'DENIED',
        details: `Missing verified originals: ${result.blocked.join(', ')}`,
        created_at: now,
      });
      throw new ConflictException(
        `بوابة الأصول الورقية (FR-008): لا يمكن اعتماد القيد قبل توثيق مطابقة الأصول التالية: ${result.blocked.join('، ')}.`,
      );
    }

    return this.getQueueDossier(user, applicationId);
  }

  async addStaffVisibleReply(user: PublicUser, applicationId: string, input: { body?: unknown }) {
    if (!['ACT-06', 'ACT-07'].includes(user.role)) {
      throw new ForbiddenException('إضافة الردود للطالب مخصصة للموظف المراجع أو المعتمد.');
    }
    const app = await this.repo.findApplicationById(applicationId);
    if (!app) throw new NotFoundException('طلب القيد غير موجود.');
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (body.length < 3 || body.length > 1000) {
      throw new BadRequestException('يرجى كتابة رد واضح (3 إلى 1000 حرف).');
    }

    await this.repo.insertVisibleReply({
      reply_id: randomUUID(),
      request_id: app.request_id,
      sender_user_id: user.userId,
      sender_name_ar: user.displayNameAr,
      sender_role: user.role,
      body,
      requires_student_action: false,
      created_at: new Date(),
    });
    return this.getQueueDossier(user, applicationId);
  }

  async addInternalNote(user: PublicUser, applicationId: string, input: { body?: unknown }) {
    if (!['ACT-06', 'ACT-07'].includes(user.role)) {
      throw new ForbiddenException('إضافة الملاحظات الداخلية مخصصة للموظف المراجع أو المعتمد.');
    }
    const app = await this.repo.findApplicationById(applicationId);
    if (!app) throw new NotFoundException('طلب القيد غير موجود.');
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (body.length < 3 || body.length > 1000) {
      throw new BadRequestException('يرجى كتابة ملاحظة واضحة (3 إلى 1000 حرف).');
    }

    await this.repo.insertInternalNote({
      note_id: randomUUID(),
      request_id: app.request_id,
      author_user_id: user.userId,
      author_name_ar: user.displayNameAr,
      author_role: user.role,
      body,
      created_at: new Date(),
    });
    return this.getQueueDossier(user, applicationId);
  }
}
