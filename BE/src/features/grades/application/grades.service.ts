import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicUser } from '../../auth/domain/auth.types.js';
import { computeLetterLabel } from '../domain/grades.types.js';
import { GradesRepository } from '../infrastructure/grades.repository.js';

@Injectable()
export class GradesService {
  constructor(private readonly repo: GradesRepository) {}

  private assertStaff(user: PublicUser): void {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('صلاحية الوصول إلى مسودات العلامات وإدارتها محصورة بكادر الكلية.');
    }
  }

  async getMyPublishedGrades(user: PublicUser) {
    if (!['ACT-03', 'ACT-04'].includes(user.role)) {
      throw new ForbiddenException('سجل العلامات المنشورة متاح للطالب الحالي أو الخريج فقط.');
    }
    const [grades, objections] = await Promise.all([
      this.repo.listPublishedForStudent(user.userId),
      this.repo.listObjectionsForStudent(user.userId),
    ]);

    return {
      grades: grades.map((g) => ({
        gradeId: g.grade_id,
        termId: g.term_id,
        courseCode: g.course_code,
        courseTitleAr: g.course_title_ar,
        numericScore: g.numeric_score,
        letterLabel: g.letter_label,
        status: g.status,
        publishedAt: g.published_at,
      })),
      objections: objections.map((o) => ({
        objectionId: o.objection_id,
        requestNo: o.request_no,
        gradeId: o.grade_id,
        courseCode: o.course_code,
        courseTitleAr: o.course_title_ar,
        originalScore: o.original_score,
        adjustedScore: o.adjusted_score,
        reasonAr: o.reason_ar,
        status: o.status,
        decisionReasonAr: o.decision_reason_ar,
        createdAt: o.created_at,
      })),
    };
  }

  async submitObjection(user: PublicUser, body: { gradeId?: unknown; reasonAr?: unknown }) {
    if (!['ACT-03', 'ACT-04'].includes(user.role)) {
      throw new ForbiddenException('تقديم الاعتراض متاح للطالب الحالي أو الخريج فقط.');
    }
    const gradeId = typeof body.gradeId === 'string' ? body.gradeId.trim() : '';
    const reasonAr = typeof body.reasonAr === 'string' ? body.reasonAr.trim() : '';
    if (!gradeId || reasonAr.length < 5) {
      throw new BadRequestException('معرّف العلامة وسبب الاعتراض (5 أحرف على الأقل) مطلوبان.');
    }

    const grade = await this.repo.findGradeById(gradeId);
    if (!grade || grade.student_user_id !== user.userId) {
      throw new NotFoundException('العلامة المطلوبة غير موجودة ضمن سجلك.');
    }
    if (grade.status !== 'PUBLISHED') {
      throw new ConflictException('لا يمكن تقديم اعتراض إلا على علامة منشورة رسمياً.');
    }

    const now = new Date();
    const requestId = `req-obj-${randomUUID().slice(0, 8)}`;
    const requestNo = `OBJ-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const objectionId = `obj-${randomUUID().slice(0, 8)}`;

    await this.repo.insertServiceRequest({
      request_id: requestId,
      request_no: requestNo,
      request_type: 'OBJECTION',
      requester_user_id: user.userId,
      status: 'SUBMITTED',
      is_reply_open: true,
      created_at: now,
      updated_at: now,
    });

    await this.repo.insertObjection({
      objection_id: objectionId,
      request_id: requestId,
      request_no: requestNo,
      grade_id: grade.grade_id,
      course_code: grade.course_code,
      course_title_ar: grade.course_title_ar,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      original_score: grade.numeric_score,
      adjusted_score: null,
      reason_ar: reasonAr,
      status: 'SUBMITTED',
      decision_reason_ar: null,
      decided_by_user_id: null,
      decided_at: null,
      created_at: now,
      updated_at: now,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'GRADE_OBJECTION_SUBMITTED',
      entity_type: 'grade_objections',
      entity_id: objectionId,
      outcome: 'ALLOWED',
      summary_ar: `تقديم اعتراض على علامة ${grade.course_code} (${requestNo}).`,
      created_at: now,
    });

    return {
      objectionId,
      requestNo,
      ...(await this.getMyPublishedGrades(user)),
    };
  }

  async getStaffOverview(user: PublicUser) {
    this.assertStaff(user);
    const [grades, objections] = await Promise.all([
      this.repo.listAllGrades(),
      this.repo.listAllObjections(),
    ]);

    const enrichedObjections = await Promise.all(
      objections.map(async (o) => {
        const notes = await this.repo.listInternalNotes(o.request_id);
        return {
          objectionId: o.objection_id,
          requestId: o.request_id,
          requestNo: o.request_no,
          gradeId: o.grade_id,
          courseCode: o.course_code,
          courseTitleAr: o.course_title_ar,
          studentNameAr: o.student_name_ar,
          originalScore: o.original_score,
          adjustedScore: o.adjusted_score,
          reasonAr: o.reason_ar,
          status: o.status,
          decisionReasonAr: o.decision_reason_ar,
          internalNotesCount: notes.length,
          createdAt: o.created_at,
        };
      }),
    );

    return {
      grades: grades.map((g) => ({
        gradeId: g.grade_id,
        termId: g.term_id,
        courseCode: g.course_code,
        courseTitleAr: g.course_title_ar,
        studentUserId: g.student_user_id,
        studentNameAr: g.student_name_ar,
        numericScore: g.numeric_score,
        letterLabel: g.letter_label,
        status: g.status,
        publishedAt: g.published_at,
      })),
      objections: enrichedObjections,
    };
  }

  async createDraftGrade(
    user: PublicUser,
    body: { studentUserId?: unknown; courseCode?: unknown; courseTitleAr?: unknown; score?: unknown; termId?: unknown },
  ) {
    if (!['ACT-05', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('رصد مسودات العلامات محصور بالمدرّس (ACT-05) أو مسؤول النظام (ACT-08).');
    }
    const studentUserId = typeof body.studentUserId === 'string' ? body.studentUserId.trim() : '';
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim() : '';
    const courseTitleAr = typeof body.courseTitleAr === 'string' ? body.courseTitleAr.trim() : courseCode;
    const termId = typeof body.termId === 'string' && body.termId.trim() ? body.termId.trim() : 'term-2026-1';
    const score = Number(body.score);

    if (!studentUserId || !courseCode || !Number.isFinite(score) || score < 0 || score > 100) {
      throw new BadRequestException('بيانات العلامة غير صالحة (العلامة بين 0 و100).');
    }

    const student = await this.repo.findUserById(studentUserId);
    if (!student) throw new NotFoundException('حساب الطالب غير موجود.');

    const now = new Date();
    const gradeId = `grd-${randomUUID().slice(0, 8)}`;
    await this.repo.insertGrade({
      grade_id: gradeId,
      term_id: termId,
      course_code: courseCode,
      course_title_ar: courseTitleAr,
      student_user_id: student.user_id,
      student_name_ar: student.display_name_ar,
      numeric_score: score,
      letter_label: computeLetterLabel(score),
      status: 'DRAFT',
      entered_by_user_id: user.userId,
      reviewed_by_user_id: null,
      published_by_user_id: null,
      published_at: null,
      updated_at: now,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'GRADE_DRAFT_CREATED',
      entity_type: 'student_grades',
      entity_id: gradeId,
      outcome: 'ALLOWED',
      summary_ar: `رصد مسودة علامة ${courseCode} للطالب ${student.display_name_ar} (${score}).`,
      created_at: now,
    });

    return { gradeId, ...(await this.getStaffOverview(user)) };
  }

  async reviewGrade(user: PublicUser, gradeId: string) {
    if (!['ACT-06', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('مراجعة العلامات قبل الاعتماد محصورة بـ ACT-06.');
    }
    const grade = await this.repo.findGradeById(gradeId);
    if (!grade) throw new NotFoundException('العلامة غير موجودة.');
    if (grade.status !== 'DRAFT') {
      throw new ConflictException('يمكن مراجعة العلامات ذات الحالة DRAFT فقط.');
    }
    await this.repo.updateGrade(gradeId, {
      status: 'REVIEWED',
      reviewed_by_user_id: user.userId,
      updated_at: new Date(),
    });
    return this.getStaffOverview(user);
  }

  async publishGrade(user: PublicUser, gradeId: string) {
    if (user.role !== 'ACT-07') {
      await this.repo.appendAudit({
        audit_id: `aud-${randomUUID().slice(0, 8)}`,
        actor_user_id: user.userId,
        actor_role: user.role,
        action: 'GRADE_PUBLISH_DENIED',
        entity_type: 'student_grades',
        entity_id: gradeId,
        outcome: 'DENIED',
        summary_ar: 'محاولة نشر علامة من غير المعتمد النهائي (ACT-07).',
        created_at: new Date(),
      });
      throw new ForbiddenException('اعتماد ونشر العلامات محصور بالمعتمد النهائي (ACT-07) فقط.');
    }
    const grade = await this.repo.findGradeById(gradeId);
    if (!grade) throw new NotFoundException('العلامة غير موجودة.');
    if (grade.status === 'PUBLISHED') {
      return this.getStaffOverview(user);
    }
    if (grade.status !== 'REVIEWED') {
      throw new ConflictException('يجب مراجعة العلامة من قِبل ACT-06 قبل اعتمادها ونشرها.');
    }
    const now = new Date();
    await this.repo.updateGrade(gradeId, {
      status: 'PUBLISHED',
      published_by_user_id: user.userId,
      published_at: now,
      updated_at: now,
    });
    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'GRADE_PUBLISHED',
      entity_type: 'student_grades',
      entity_id: gradeId,
      outcome: 'ALLOWED',
      summary_ar: `اعتماد ونشر علامة ${grade.course_code} للطالب ${grade.student_name_ar}.`,
      created_at: now,
    });
    return this.getStaffOverview(user);
  }

  async decideObjection(
    user: PublicUser,
    objectionId: string,
    body: { decision?: unknown; adjustedScore?: unknown; decisionReasonAr?: unknown },
  ) {
    if (user.role !== 'ACT-07') {
      throw new ForbiddenException('البتّ النهائي في الاعتراضات محصور بالمعتمد النهائي (ACT-07).');
    }
    const objection = await this.repo.findObjectionById(objectionId);
    if (!objection) throw new NotFoundException('طلب الاعتراض غير موجود.');
    if (objection.status === 'UPHELD_ADJUSTED' || objection.status === 'REJECTED') {
      throw new ConflictException('تم البتّ في هذا الاعتراض مسبقاً.');
    }

    const decision =
      body.decision === 'UPHELD_ADJUSTED' || body.decision === 'REJECTED' ? body.decision : null;
    const reasonAr = typeof body.decisionReasonAr === 'string' ? body.decisionReasonAr.trim() : '';
    if (!decision || reasonAr.length < 5) {
      throw new BadRequestException('القرار وسبب القرار (5 أحرف على الأقل) مطلوبان.');
    }

    let adjustedScore: number | null = null;
    const now = new Date();
    if (decision === 'UPHELD_ADJUSTED') {
      const n = Number(body.adjustedScore);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        throw new BadRequestException('العلامة المعدّلة يجب أن تكون بين 0 و100.');
      }
      adjustedScore = n;
      await this.repo.updateGrade(objection.grade_id, {
        numeric_score: n,
        letter_label: computeLetterLabel(n),
        updated_at: now,
      });
    }

    await this.repo.updateObjection(objectionId, {
      status: decision,
      adjusted_score: adjustedScore,
      decision_reason_ar: reasonAr,
      decided_by_user_id: user.userId,
      decided_at: now,
      updated_at: now,
    });
    await this.repo.updateServiceRequestStatus(objection.request_id, decision, false);

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: decision === 'UPHELD_ADJUSTED' ? 'OBJECTION_UPHELD_ADJUSTED' : 'OBJECTION_REJECTED',
      entity_type: 'grade_objections',
      entity_id: objectionId,
      outcome: 'ALLOWED',
      summary_ar: `قرار الاعتراض ${objection.request_no}: ${decision}.`,
      created_at: now,
    });

    return this.getStaffOverview(user);
  }
}
