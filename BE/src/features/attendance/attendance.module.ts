import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  ConflictException,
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

export interface AttendanceSessionDoc {
  session_id: string;
  course_code: string;
  section_id: string;
  instructor_user_id: string;
  secret_seed: string;
  window_open: boolean;
  created_at: Date;
}

export interface AttendanceRecordDoc {
  record_id: string;
  session_id: string;
  course_code: string;
  student_user_id: string;
  student_name_ar: string;
  status: 'PRESENT' | 'ABSENT' | 'EXCUSED';
  excuse_id: string | null;
  checked_in_at: Date;
}

export interface ExcusePetitionDoc {
  excuse_id: string;
  student_user_id: string;
  student_name_ar: string;
  course_code: string;
  session_id: string | null;
  excuse_type: 'MEDICAL' | 'OFFICIAL_COMPETITION' | 'EMERGENCY';
  reason_ar: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decision_note_ar: string | null;
  decided_by_user_id: string | null;
  created_at: Date;
}

const ROTATION_MS = 30_000; // 30-second rotating dynamic QR token

function rotatingToken(secretSeed: string, bucket: number): string {
  return createHash('sha256').update(`${secretSeed}:${bucket}`).digest('hex').slice(0, 8).toUpperCase();
}

@Injectable()
export class AttendanceService {
  constructor(private readonly mongo: MongoService) {}

  async createSession(actor: PublicUser, body: { courseCode?: unknown; sectionId?: unknown }) {
    if (!['ACT-05', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('فتح جلسة حضور QR محصور بالمدرّس أو الإدارة.');
    }
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim() : '';
    const sectionId = typeof body.sectionId === 'string' ? body.sectionId.trim() : '';
    if (!courseCode || !sectionId) throw new BadRequestException('المقرر والشعبة مطلوبان.');

    const db = await this.mongo.getDb();
    const sessionId = `att-${randomUUID().slice(0, 8)}`;
    const secretSeed = randomBytes(16).toString('hex');
    const now = new Date();
    await db.collection<AttendanceSessionDoc>('attendance_sessions').insertOne({
      session_id: sessionId,
      course_code: courseCode,
      section_id: sectionId,
      instructor_user_id: actor.userId,
      secret_seed: secretSeed,
      window_open: true,
      created_at: now,
    });
    const bucket = Math.floor(now.getTime() / ROTATION_MS);
    return {
      sessionId,
      courseCode,
      sectionId,
      currentToken: rotatingToken(secretSeed, bucket),
      rotatesEverySeconds: 30,
    };
  }

  async getSessionToken(actor: PublicUser, sessionId: string) {
    if (!['ACT-05', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('عرض رمز الحضور المتجدّد محصور بالمدرّس.');
    }
    const db = await this.mongo.getDb();
    const s = await db.collection<AttendanceSessionDoc>('attendance_sessions').findOne({ session_id: sessionId });
    if (!s) throw new NotFoundException('جلسة الحضور غير موجودة.');
    const bucket = Math.floor(Date.now() / ROTATION_MS);
    const records = await db.collection<AttendanceRecordDoc>('attendance_records').find({ session_id: sessionId }).toArray();
    return {
      sessionId: s.session_id,
      courseCode: s.course_code,
      sectionId: s.section_id,
      windowOpen: s.window_open,
      currentToken: rotatingToken(s.secret_seed, bucket),
      rotatesEverySeconds: 30,
      attendeesCount: records.filter((r) => r.status === 'PRESENT').length,
    };
  }

  async checkIn(user: PublicUser, sessionId: string, body: { token?: unknown }) {
    if (user.role !== 'ACT-03') throw new ForbiddenException('تسجيل الحضور متاح للطالب الحالي (ACT-03) فقط.');
    const token = typeof body.token === 'string' ? body.token.trim().toUpperCase() : '';
    const db = await this.mongo.getDb();
    const s = await db.collection<AttendanceSessionDoc>('attendance_sessions').findOne({ session_id: sessionId });
    if (!s || !s.window_open) throw new NotFoundException('جلسة الحضور غير مفتوحة.');

    const bucket = Math.floor(Date.now() / ROTATION_MS);
    const validNow = rotatingToken(s.secret_seed, bucket);
    const validPrev = rotatingToken(s.secret_seed, bucket - 1);
    if (token !== validNow && token !== validPrev) {
      throw new ForbiddenException('رمز الحضور منتهي الصلاحية أو غير صحيح (يُجدّد الرمز كل 30 ثانية لمنع مشاركة الصور).');
    }

    const exists = await db.collection<AttendanceRecordDoc>('attendance_records').findOne({
      session_id: sessionId,
      student_user_id: user.userId,
    });
    if (exists) throw new ConflictException('تم تسجيل حضورك مسبقاً في هذه الجلسة.');

    await db.collection<AttendanceRecordDoc>('attendance_records').insertOne({
      record_id: `ar-${randomUUID().slice(0, 8)}`,
      session_id: sessionId,
      course_code: s.course_code,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      status: 'PRESENT',
      excuse_id: null,
      checked_in_at: new Date(),
    });
    return { status: 'PRESENT', messageAr: 'تم تسجيل حضورك بنجاح.', ...(await this.getMySummary(user)) };
  }

  async getMySummary(user: PublicUser) {
    const db = await this.mongo.getDb();
    const [records, excuses] = await Promise.all([
      db.collection<AttendanceRecordDoc>('attendance_records').find({ student_user_id: user.userId }).sort({ checked_in_at: -1 }).toArray(),
      db.collection<ExcusePetitionDoc>('excuse_petitions').find({ student_user_id: user.userId }).sort({ created_at: -1 }).toArray(),
    ]);
    const total = records.length;
    const attendedOrExcused = records.filter((r) => r.status === 'PRESENT' || r.status === 'EXCUSED').length;
    const attendancePct = total === 0 ? 100 : Math.round((attendedOrExcused / total) * 100);
    return {
      attendancePct,
      deprivationWarning: total > 0 && attendancePct < 70,
      records: records.map((r) => ({
        recordId: r.record_id,
        sessionId: r.session_id,
        courseCode: r.course_code,
        status: r.status,
        checkedInAt: r.checked_in_at,
      })),
      excuses: excuses.map((e) => ({
        excuseId: e.excuse_id,
        courseCode: e.course_code,
        sessionId: e.session_id,
        excuseType: e.excuse_type,
        reasonAr: e.reason_ar,
        status: e.status,
        decisionNoteAr: e.decision_note_ar,
        createdAt: e.created_at,
      })),
    };
  }

  // === Feature #6: Excuse Petitions & Auto-Sync ===
  async submitExcuse(
    user: PublicUser,
    body: { courseCode?: unknown; sessionId?: unknown; excuseType?: unknown; reasonAr?: unknown },
  ) {
    if (user.role !== 'ACT-03') throw new ForbiddenException('تقديم عذر الغياب متاح للطالب الحالي فقط.');
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim() : '';
    const reasonAr = typeof body.reasonAr === 'string' ? body.reasonAr.trim() : '';
    const typeRaw = String(body.excuseType ?? 'MEDICAL');
    const excuseType: ExcusePetitionDoc['excuse_type'] = ['MEDICAL', 'OFFICIAL_COMPETITION', 'EMERGENCY'].includes(typeRaw)
      ? (typeRaw as ExcusePetitionDoc['excuse_type'])
      : 'MEDICAL';
    if (!courseCode || reasonAr.length < 5) throw new BadRequestException('المقرر وسبب العذر (5 أحرف+) مطلوبان.');

    const db = await this.mongo.getDb();
    const excuseId = `exc-${randomUUID().slice(0, 8)}`;
    await db.collection<ExcusePetitionDoc>('excuse_petitions').insertOne({
      excuse_id: excuseId,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      course_code: courseCode,
      session_id: typeof body.sessionId === 'string' && body.sessionId.trim() ? body.sessionId.trim() : null,
      excuse_type: excuseType,
      reason_ar: reasonAr,
      status: 'PENDING',
      decision_note_ar: null,
      decided_by_user_id: null,
      created_at: new Date(),
    });
    return { excuseId, ...(await this.getMySummary(user)) };
  }

  async listExcusesQueue(actor: PublicUser) {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('قائمة أعذار الغياب محصورة بكادر الكلية.');
    }
    const db = await this.mongo.getDb();
    const excuses = await db.collection<ExcusePetitionDoc>('excuse_petitions').find({}).sort({ created_at: -1 }).toArray();
    return { excuses };
  }

  async decideExcuse(
    actor: PublicUser,
    excuseId: string,
    body: { decision?: unknown; decisionNoteAr?: unknown },
  ) {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('البتّ في الأعذار محصور بكادر الكلية.');
    }
    const decision = body.decision === 'APPROVED' || body.decision === 'REJECTED' ? body.decision : null;
    if (!decision) throw new BadRequestException('القرار يجب أن يكون APPROVED أو REJECTED.');

    const db = await this.mongo.getDb();
    const exc = await db.collection<ExcusePetitionDoc>('excuse_petitions').findOne({ excuse_id: excuseId });
    if (!exc) throw new NotFoundException('طلب العذر غير موجود.');

    await db.collection<ExcusePetitionDoc>('excuse_petitions').updateOne(
      { excuse_id: excuseId },
      {
        $set: {
          status: decision,
          decision_note_ar: typeof body.decisionNoteAr === 'string' ? body.decisionNoteAr.trim() : null,
          decided_by_user_id: actor.userId,
        },
      },
    );

    let syncedCount = 0;
    if (decision === 'APPROVED') {
      // Auto-sync matching ABSENT attendance record -> EXCUSED
      const filter = exc.session_id
        ? { session_id: exc.session_id, student_user_id: exc.student_user_id, status: 'ABSENT' as const }
        : { course_code: exc.course_code, student_user_id: exc.student_user_id, status: 'ABSENT' as const };
      const res = await db.collection<AttendanceRecordDoc>('attendance_records').updateMany(filter, {
        $set: { status: 'EXCUSED', excuse_id: excuseId },
      });
      syncedCount = res.modifiedCount;
    }

    return { syncedRecordsCount: syncedCount, ...(await this.listExcusesQueue(actor)) };
  }
}

@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly auth: AuthService,
    private readonly service: AttendanceService,
  ) {}

  @Post('sessions')
  @HttpCode(201)
  async createSession(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { courseCode?: unknown; sectionId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.createSession(user, body ?? {});
  }

  @Get('sessions/:sessionId/token')
  async sessionToken(
    @Headers('authorization') authorization: string | undefined,
    @Param('sessionId') sessionId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.getSessionToken(user, sessionId);
  }

  @Post('sessions/:sessionId/check-in')
  @HttpCode(200)
  async checkIn(
    @Headers('authorization') authorization: string | undefined,
    @Param('sessionId') sessionId: string,
    @Body() body: { token?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.checkIn(user, sessionId, body ?? {});
  }

  @Get('my')
  async my(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.getMySummary(user);
  }

  @Post('excuses')
  @HttpCode(201)
  async submitExcuse(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { courseCode?: unknown; sessionId?: unknown; excuseType?: unknown; reasonAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.submitExcuse(user, body ?? {});
  }

  @Get('excuses/manage')
  async excusesQueue(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.listExcusesQueue(user);
  }

  @Post('excuses/:excuseId/decide')
  @HttpCode(200)
  async decideExcuse(
    @Headers('authorization') authorization: string | undefined,
    @Param('excuseId') excuseId: string,
    @Body() body: { decision?: unknown; decisionNoteAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.decideExcuse(user, excuseId, body ?? {});
  }
}

@Module({
  imports: [AuthModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
