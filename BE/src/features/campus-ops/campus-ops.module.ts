import { randomUUID } from 'node:crypto';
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

export interface ExamScheduleDoc {
  exam_id: string;
  course_code: string;
  course_title_ar: string;
  exam_date: string;
  start_time: string;
  room_code: string;
  proctor_name_ar: string;
  allocations: { student_user_id: string; student_name_ar: string; seat_no: string; room_code: string }[];
  created_at: Date;
}

export interface OfficeHourSlotDoc {
  slot_id: string;
  instructor_user_id: string;
  instructor_name_ar: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  location_ar: string;
  max_students: number;
  bookings: { student_user_id: string; student_name_ar: string; topic_ar: string; booked_at: Date }[];
}

export interface EarlyAlertDoc {
  alert_id: string;
  student_user_id: string;
  student_name_ar: string;
  trigger_type: 'LOW_ATTENDANCE' | 'LOW_GRADE' | 'NO_LAB_GROUP';
  summary_ar: string;
  status: 'OPEN' | 'CONTACTED' | 'RESOLVED';
  advisor_note_ar: string | null;
  created_at: Date;
}

@Injectable()
export class CampusOpsService {
  constructor(private readonly mongo: MongoService) {}

  // === Feature #8: Exam Seating & Proctoring ===
  async listExams(user: PublicUser) {
    const db = await this.mongo.getDb();
    const exams = await db.collection<ExamScheduleDoc>('exam_schedules').find({}).sort({ exam_date: 1 }).toArray();
    const isStaff = ['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(user.role);
    return {
      exams: exams.map((e) => ({
        examId: e.exam_id,
        courseCode: e.course_code,
        courseTitleAr: e.course_title_ar,
        examDate: e.exam_date,
        startTime: e.start_time,
        roomCode: e.room_code,
        proctorNameAr: e.proctor_name_ar,
        myAllocation: e.allocations.find((a) => a.student_user_id === user.userId) ?? null,
        allocationsCount: e.allocations.length,
        ...(isStaff ? { allocations: e.allocations } : {}),
      })),
    };
  }

  async createExamWithSeating(
    actor: PublicUser,
    body: { courseCode?: unknown; courseTitleAr?: unknown; examDate?: unknown; startTime?: unknown; roomCode?: unknown },
  ) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('جدولة الامتحانات وتوزيع المقاعد محصور بالإدارة.');
    }
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim() : '';
    const examDate = typeof body.examDate === 'string' ? body.examDate.trim() : '';
    const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '09:00';
    const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim() : 'ITE-HALL-1';
    if (!courseCode || !examDate) throw new BadRequestException('المقرر وتاريخ الامتحان مطلوبان.');

    const db = await this.mongo.getDb();
    const students = await db
      .collection<{ user_id: string; display_name_ar: string }>('user_accounts')
      .find({ primary_actor_role: 'ACT-03', account_status: 'ACTIVE' })
      .sort({ user_id: 1 })
      .toArray();
    const faculty = await db
      .collection<{ display_name_ar: string }>('user_accounts')
      .find({ primary_actor_role: 'ACT-05', account_status: 'ACTIVE' })
      .toArray();

    const examId = `exm-${randomUUID().slice(0, 8)}`;
    const proctorName = faculty[0]?.display_name_ar ?? 'د. مازن العلي (تجريبي)';
    const allocations = students.map((s, i) => ({
      student_user_id: s.user_id,
      student_name_ar: s.display_name_ar,
      room_code: roomCode,
      seat_no: `${roomCode}-S${String(i + 1).padStart(2, '0')}`,
    }));

    await db.collection<ExamScheduleDoc>('exam_schedules').insertOne({
      exam_id: examId,
      course_code: courseCode,
      course_title_ar: typeof body.courseTitleAr === 'string' && body.courseTitleAr.trim() ? body.courseTitleAr.trim() : courseCode,
      exam_date: examDate,
      start_time: startTime,
      room_code: roomCode,
      proctor_name_ar: proctorName,
      allocations,
      created_at: new Date(),
    });
    return this.listExams(actor);
  }

  // === Feature #9: Office Hours Booking ===
  async listOfficeHours() {
    const db = await this.mongo.getDb();
    const slots = await db.collection<OfficeHourSlotDoc>('office_hour_slots').find({}).sort({ day_of_week: 1, start_time: 1 }).toArray();
    return {
      slots: slots.map((s) => ({
        slotId: s.slot_id,
        instructorNameAr: s.instructor_name_ar,
        dayOfWeek: s.day_of_week,
        startTime: s.start_time,
        endTime: s.end_time,
        locationAr: s.location_ar,
        maxStudents: s.max_students,
        bookedCount: s.bookings.length,
        availableSpots: Math.max(0, s.max_students - s.bookings.length),
        bookings: s.bookings,
      })),
    };
  }

  async createOfficeHour(
    actor: PublicUser,
    body: { dayOfWeek?: unknown; startTime?: unknown; endTime?: unknown; locationAr?: unknown; maxStudents?: unknown },
  ) {
    if (!['ACT-05', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('إضافة الساعات المكتبية محصورة بالمدرّس أو الإدارة.');
    }
    const dayOfWeek = typeof body.dayOfWeek === 'string' ? body.dayOfWeek.trim() : '';
    const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '';
    const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : '';
    const locationAr = typeof body.locationAr === 'string' ? body.locationAr.trim() : 'مكتب المدرّس';
    const maxStudents = Number(body.maxStudents ?? 3);
    if (!dayOfWeek || !startTime || !endTime || maxStudents < 1) {
      throw new BadRequestException('بيانات الساعة المكتبية غير مكتملة.');
    }
    const db = await this.mongo.getDb();
    await db.collection<OfficeHourSlotDoc>('office_hour_slots').insertOne({
      slot_id: `oh-${randomUUID().slice(0, 8)}`,
      instructor_user_id: actor.userId,
      instructor_name_ar: actor.displayNameAr,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      location_ar: locationAr,
      max_students: maxStudents,
      bookings: [],
    });
    return this.listOfficeHours();
  }

  async bookOfficeHour(user: PublicUser, slotId: string, body: { topicAr?: unknown }) {
    if (user.role !== 'ACT-03') throw new ForbiddenException('حجز الساعات المكتبية متاح للطالب الحالي فقط.');
    const topicAr = typeof body.topicAr === 'string' && body.topicAr.trim() ? body.topicAr.trim() : 'مراجعة أكاديمية / مشروع';
    const db = await this.mongo.getDb();
    const res = await db.collection<OfficeHourSlotDoc>('office_hour_slots').updateOne(
      {
        slot_id: slotId,
        'bookings.student_user_id': { $ne: user.userId },
        $expr: { $lt: [{ $size: '$bookings' }, '$max_students'] },
      },
      {
        $push: {
          bookings: {
            student_user_id: user.userId,
            student_name_ar: user.displayNameAr,
            topic_ar: topicAr,
            booked_at: new Date(),
          },
        },
      },
    );
    if (res.matchedCount === 0) {
      throw new ConflictException('الموعد ممتلئ أو قمت بحجزه مسبقاً.');
    }
    return this.listOfficeHours();
  }

  // === Feature #10: Early Alert Dashboard ===
  async listEarlyAlerts(actor: PublicUser) {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('لوحة الإنذار المبكّر محصورة بكادر الكلية.');
    }
    const db = await this.mongo.getDb();
    const alerts = await db.collection<EarlyAlertDoc>('early_alerts').find({}).sort({ created_at: -1 }).toArray();
    return { alerts };
  }

  async runEarlyAlertScan(actor: PublicUser) {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('تشغيل فحص الإنذار المبكّر محصور بكادر الكلية.');
    }
    const db = await this.mongo.getDb();
    const [students, grades, labJoined] = await Promise.all([
      db.collection<{ user_id: string; display_name_ar: string }>('user_accounts').find({ primary_actor_role: 'ACT-03', account_status: 'ACTIVE' }).toArray(),
      db.collection<{ student_user_id: string; course_code: string; numeric_score: number; status: string }>('student_grades').find({ status: 'PUBLISHED', numeric_score: { $lt: 60 } }).toArray(),
      db.collection<{ student_user_id: string }>('lab_group_members').find({ status: 'JOINED' }).toArray(),
    ]);
    const joinedSet = new Set(labJoined.map((m) => m.student_user_id));
    let createdCount = 0;
    const now = new Date();

    for (const g of grades) {
      const stu = students.find((s) => s.user_id === g.student_user_id);
      if (!stu) continue;
      const exists = await db.collection<EarlyAlertDoc>('early_alerts').findOne({
        student_user_id: stu.user_id,
        trigger_type: 'LOW_GRADE',
        status: { $ne: 'RESOLVED' },
      });
      if (!exists) {
        await db.collection<EarlyAlertDoc>('early_alerts').insertOne({
          alert_id: `alr-${randomUUID().slice(0, 8)}`,
          student_user_id: stu.user_id,
          student_name_ar: stu.display_name_ar,
          trigger_type: 'LOW_GRADE',
          summary_ar: `علامة منخفضة في ${g.course_code} (${g.numeric_score}/100) — يُوصى بالتواصل الإرشادي.`,
          status: 'OPEN',
          advisor_note_ar: null,
          created_at: now,
        });
        createdCount++;
      }
    }

    for (const stu of students) {
      if (joinedSet.has(stu.user_id)) continue;
      const exists = await db.collection<EarlyAlertDoc>('early_alerts').findOne({
        student_user_id: stu.user_id,
        trigger_type: 'NO_LAB_GROUP',
        status: { $ne: 'RESOLVED' },
      });
      if (!exists) {
        await db.collection<EarlyAlertDoc>('early_alerts').insertOne({
          alert_id: `alr-${randomUUID().slice(0, 8)}`,
          student_user_id: stu.user_id,
          student_name_ar: stu.display_name_ar,
          trigger_type: 'NO_LAB_GROUP',
          summary_ar: 'الطالب غير منضم إلى أي غروب عملي بعد.',
          status: 'OPEN',
          advisor_note_ar: null,
          created_at: now,
        });
        createdCount++;
      }
    }

    return { createdCount, ...(await this.listEarlyAlerts(actor)) };
  }

  async updateAlertStatus(
    actor: PublicUser,
    alertId: string,
    body: { status?: unknown; advisorNoteAr?: unknown },
  ) {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('متابعة الإنذار محصورة بكادر الكلية.');
    }
    const status = body.status === 'OPEN' || body.status === 'CONTACTED' || body.status === 'RESOLVED' ? body.status : null;
    if (!status) throw new BadRequestException('الحالة غير صالحة.');
    const db = await this.mongo.getDb();
    await db.collection<EarlyAlertDoc>('early_alerts').updateOne(
      { alert_id: alertId },
      {
        $set: {
          status,
          advisor_note_ar: typeof body.advisorNoteAr === 'string' ? body.advisorNoteAr.trim() : null,
        },
      },
    );
    return this.listEarlyAlerts(actor);
  }
}

@Controller('campus-ops')
export class CampusOpsController {
  constructor(
    private readonly auth: AuthService,
    private readonly service: CampusOpsService,
  ) {}

  @Get('exams')
  async exams(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.listExams(user);
  }

  @Post('exams')
  @HttpCode(201)
  async createExam(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { courseCode?: unknown; courseTitleAr?: unknown; examDate?: unknown; startTime?: unknown; roomCode?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.createExamWithSeating(user, body ?? {});
  }

  @Get('office-hours')
  async officeHours() {
    return this.service.listOfficeHours();
  }

  @Post('office-hours')
  @HttpCode(201)
  async createOfficeHour(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { dayOfWeek?: unknown; startTime?: unknown; endTime?: unknown; locationAr?: unknown; maxStudents?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.createOfficeHour(user, body ?? {});
  }

  @Post('office-hours/:slotId/book')
  @HttpCode(200)
  async book(
    @Headers('authorization') authorization: string | undefined,
    @Param('slotId') slotId: string,
    @Body() body: { topicAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.bookOfficeHour(user, slotId, body ?? {});
  }

  @Get('early-alerts')
  async alerts(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.listEarlyAlerts(user);
  }

  @Post('early-alerts/run')
  @HttpCode(200)
  async runScan(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.runEarlyAlertScan(user);
  }

  @Post('early-alerts/:alertId/status')
  @HttpCode(200)
  async updateAlert(
    @Headers('authorization') authorization: string | undefined,
    @Param('alertId') alertId: string,
    @Body() body: { status?: unknown; advisorNoteAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.updateAlertStatus(user, alertId, body ?? {});
  }
}

@Module({
  imports: [AuthModule],
  controllers: [CampusOpsController],
  providers: [CampusOpsService],
})
export class CampusOpsModule {}
