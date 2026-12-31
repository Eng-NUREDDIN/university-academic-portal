import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { extractBearerToken } from '../../platform/http/bearer.js';
import { MongoService } from '../../platform/database/mongo.service.js';
import { AuthService } from '../auth/application/auth.service.js';
import { AuthModule } from '../auth/auth.module.js';
import type { PublicUser } from '../auth/domain/auth.types.js';

export interface DocumentVerificationDoc {
  verify_code: string;
  doc_request_id: string | null;
  student_user_id: string;
  student_name_ar: string;
  doc_title_ar: string;
  issued_by_user_id: string;
  issued_at: Date;
  sha256_signature: string;
  status: 'VALID' | 'REVOKED';
}

export const CLEARANCE_DEPARTMENTS = ['LIBRARY', 'LABS', 'FINANCE', 'STUDENT_AFFAIRS', 'DEANSHIP'] as const;
export type ClearanceDept = (typeof CLEARANCE_DEPARTMENTS)[number];

export const CLEARANCE_LABELS_AR: Record<ClearanceDept, string> = {
  LIBRARY: 'المكتبة المركزية',
  LABS: 'المخابر والتجهيزات',
  FINANCE: 'الشؤون المالية',
  STUDENT_AFFAIRS: 'شؤون الطلاب',
  DEANSHIP: 'العمادة والاعتماد النهائي',
};

export interface GraduationClearanceDoc {
  student_user_id: string;
  student_name_ar: string;
  checks: Record<ClearanceDept, { status: 'PENDING' | 'CLEARED' | 'HOLD'; note_ar: string | null; updated_by: string | null; updated_at: Date | null }>;
  overall_status: 'IN_PROGRESS' | 'CLEARANCE_COMPLETE';
  updated_at: Date;
}

@Injectable()
export class VerificationService {
  constructor(private readonly mongo: MongoService) {}

  private buildSignature(code: string, studentName: string, docTitle: string, issuedAt: Date): string {
    return createHash('sha256')
      .update(`${code}|${studentName}|${docTitle}|${issuedAt.toISOString()}`)
      .digest('hex')
      .slice(0, 24)
      .toUpperCase();
  }

  async issueVerification(
    actor: PublicUser,
    body: { studentUserId?: unknown; docTitleAr?: unknown; docRequestId?: unknown },
  ) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('إصدار رمز التحقق QR محصور بموظفي الإدارة.');
    }
    const studentUserId = typeof body.studentUserId === 'string' ? body.studentUserId.trim() : '';
    const docTitleAr = typeof body.docTitleAr === 'string' ? body.docTitleAr.trim() : '';
    if (!studentUserId || docTitleAr.length < 3) {
      throw new BadRequestException('معرّف الطالب وعنوان الوثيقة مطلوبان.');
    }
    const db = await this.mongo.getDb();
    const stu = await db.collection<{ user_id: string; display_name_ar: string }>('user_accounts').findOne({ user_id: studentUserId });
    if (!stu) throw new NotFoundException('حساب الطالب غير موجود.');

    const now = new Date();
    const verifyCode = `ITE-${randomUUID().slice(0, 8).toUpperCase()}`;
    const signature = this.buildSignature(verifyCode, stu.display_name_ar, docTitleAr, now);
    const doc: DocumentVerificationDoc = {
      verify_code: verifyCode,
      doc_request_id: typeof body.docRequestId === 'string' ? body.docRequestId : null,
      student_user_id: stu.user_id,
      student_name_ar: stu.display_name_ar,
      doc_title_ar: docTitleAr,
      issued_by_user_id: actor.userId,
      issued_at: now,
      sha256_signature: signature,
      status: 'VALID',
    };
    await db.collection<DocumentVerificationDoc>('document_verifications').insertOne(doc);
    return {
      verifyCode: doc.verify_code,
      studentNameAr: doc.student_name_ar,
      docTitleAr: doc.doc_title_ar,
      issuedAt: doc.issued_at,
      signature: doc.sha256_signature,
      status: doc.status,
      verifyPath: `/api/v1/verification/public/${doc.verify_code}`,
    };
  }

  async verifyPublic(verifyCode: string) {
    const db = await this.mongo.getDb();
    const doc = await db
      .collection<DocumentVerificationDoc>('document_verifications')
      .findOne({ verify_code: verifyCode.trim().toUpperCase() });
    if (!doc) {
      return { valid: false, messageAr: 'رمز التحقق غير موجود أو غير صحيح.' };
    }
    return {
      valid: doc.status === 'VALID',
      verifyCode: doc.verify_code,
      studentNameAr: doc.student_name_ar,
      docTitleAr: doc.doc_title_ar,
      issuedAt: doc.issued_at,
      signature: doc.sha256_signature,
      status: doc.status,
      messageAr: doc.status === 'VALID' ? 'الوثيقة أصلية وموثّقة رسمياً من كلية الهندسة المعلوماتية.' : 'تم إلغاء هذه الوثيقة.',
    };
  }

  async listMyVerifications(user: PublicUser) {
    const db = await this.mongo.getDb();
    const rows = await db
      .collection<DocumentVerificationDoc>('document_verifications')
      .find({ student_user_id: user.userId })
      .sort({ issued_at: -1 })
      .toArray();
    return {
      verifications: rows.map((d) => ({
        verifyCode: d.verify_code,
        docTitleAr: d.doc_title_ar,
        issuedAt: d.issued_at,
        signature: d.sha256_signature,
        status: d.status,
        verifyPath: `/api/v1/verification/public/${d.verify_code}`,
      })),
    };
  }

  async revokeVerification(actor: PublicUser, verifyCode: string) {
    if (!['ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('إلغاء وثيقة موثّقة محصور بـ ACT-07 أو ACT-08.');
    }
    const db = await this.mongo.getDb();
    await db
      .collection<DocumentVerificationDoc>('document_verifications')
      .updateOne({ verify_code: verifyCode.trim().toUpperCase() }, { $set: { status: 'REVOKED' } });
    return this.verifyPublic(verifyCode);
  }

  // === Feature #7: Digital Graduation Clearance Checklist ===
  private emptyChecks(): GraduationClearanceDoc['checks'] {
    const out = {} as GraduationClearanceDoc['checks'];
    for (const d of CLEARANCE_DEPARTMENTS) {
      out[d] = { status: 'PENDING', note_ar: null, updated_by: null, updated_at: null };
    }
    return out;
  }

  async getOrCreateClearance(studentUserId: string): Promise<GraduationClearanceDoc> {
    const db = await this.mongo.getDb();
    let doc: GraduationClearanceDoc | null = await db
      .collection<GraduationClearanceDoc>('graduation_clearances')
      .findOne({ student_user_id: studentUserId });
    if (!doc) {
      const stu = await db.collection<{ display_name_ar: string }>('user_accounts').findOne({ user_id: studentUserId });
      const created: GraduationClearanceDoc = {
        student_user_id: studentUserId,
        student_name_ar: stu?.display_name_ar ?? studentUserId,
        checks: this.emptyChecks(),
        overall_status: 'IN_PROGRESS',
        updated_at: new Date(),
      };
      await db.collection<GraduationClearanceDoc>('graduation_clearances').insertOne(created);
      return created;
    }
    return doc;
  }

  private formatClearance(doc: GraduationClearanceDoc) {
    return {
      studentUserId: doc.student_user_id,
      studentNameAr: doc.student_name_ar,
      overallStatus: doc.overall_status,
      items: CLEARANCE_DEPARTMENTS.map((dept) => ({
        department: dept,
        labelAr: CLEARANCE_LABELS_AR[dept],
        status: doc.checks[dept]?.status ?? 'PENDING',
        noteAr: doc.checks[dept]?.note_ar ?? null,
        updatedAt: doc.checks[dept]?.updated_at ?? null,
      })),
    };
  }

  async getMyClearance(user: PublicUser) {
    const doc = await this.getOrCreateClearance(user.userId);
    return this.formatClearance(doc);
  }

  async listAllClearances(actor: PublicUser) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('قائمة براءة الذمة محصورة بموظفي الإدارة.');
    }
    const db = await this.mongo.getDb();
    const docs = await db.collection<GraduationClearanceDoc>('graduation_clearances').find({}).sort({ updated_at: -1 }).toArray();
    return { clearances: docs.map((d) => this.formatClearance(d)) };
  }

  async updateClearanceStep(
    actor: PublicUser,
    studentUserId: string,
    body: { department?: unknown; status?: unknown; noteAr?: unknown },
  ) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('تحديث بنود براءة الذمة محصور بموظفي الإدارة.');
    }
    const dept = String(body.department ?? '') as ClearanceDept;
    if (!(CLEARANCE_DEPARTMENTS as readonly string[]).includes(dept)) {
      throw new BadRequestException('القسم غير صالح.');
    }
    if (dept === 'DEANSHIP' && actor.role !== 'ACT-07') {
      throw new ForbiddenException('اعتماد العمادة النهائي لبراءة الذمة محصور بـ ACT-07.');
    }
    const status = body.status === 'CLEARED' || body.status === 'HOLD' || body.status === 'PENDING' ? body.status : null;
    if (!status) throw new BadRequestException('الحالة غير صالحة (CLEARED / HOLD / PENDING).');

    const doc = await this.getOrCreateClearance(studentUserId);
    doc.checks[dept] = {
      status,
      note_ar: typeof body.noteAr === 'string' && body.noteAr.trim() ? body.noteAr.trim() : null,
      updated_by: actor.userId,
      updated_at: new Date(),
    };
    const allCleared = CLEARANCE_DEPARTMENTS.every((d) => doc.checks[d]?.status === 'CLEARED');
    doc.overall_status = allCleared ? 'CLEARANCE_COMPLETE' : 'IN_PROGRESS';
    doc.updated_at = new Date();

    const db = await this.mongo.getDb();
    await db
      .collection<GraduationClearanceDoc>('graduation_clearances')
      .updateOne({ student_user_id: studentUserId }, { $set: doc });

    return this.formatClearance(doc);
  }
}

@Controller('verification')
export class VerificationController {
  constructor(
    private readonly auth: AuthService,
    private readonly service: VerificationService,
  ) {}

  @Get('public/:verifyCode')
  async publicVerify(@Param('verifyCode') verifyCode: string) {
    return this.service.verifyPublic(verifyCode);
  }

  @Get('my')
  async myVerifications(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.listMyVerifications(user);
  }

  @Post('issue')
  @HttpCode(201)
  async issue(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { studentUserId?: unknown; docTitleAr?: unknown; docRequestId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.issueVerification(user, body ?? {});
  }

  @Post(':verifyCode/revoke')
  @HttpCode(200)
  async revoke(
    @Headers('authorization') authorization: string | undefined,
    @Param('verifyCode') verifyCode: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.revokeVerification(user, verifyCode);
  }

  @Get('clearance/my')
  async myClearance(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.getMyClearance(user);
  }

  @Get('clearance/manage')
  async allClearances(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.listAllClearances(user);
  }

  @Post('clearance/manage/:studentUserId')
  @HttpCode(200)
  async updateClearance(
    @Headers('authorization') authorization: string | undefined,
    @Param('studentUserId') studentUserId: string,
    @Body() body: { department?: unknown; status?: unknown; noteAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.updateClearanceStep(user, studentUserId, body ?? {});
  }
}

@Module({
  imports: [AuthModule],
  controllers: [VerificationController],
  providers: [VerificationService],
})
export class VerificationModule {}
