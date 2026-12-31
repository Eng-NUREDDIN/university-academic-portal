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
  Query,
} from '@nestjs/common';
import { extractBearerToken } from '../../platform/http/bearer.js';
import { MongoService } from '../../platform/database/mongo.service.js';
import { AuthService } from '../auth/application/auth.service.js';
import { AuthModule } from '../auth/auth.module.js';
import type { PublicUser } from '../auth/domain/auth.types.js';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module.js';

export interface WaitlistDoc {
  waitlist_id: string;
  section_id: string;
  course_code: string;
  student_user_id: string;
  student_name_ar: string;
  status: 'WAITING' | 'OFFERED' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED';
  offer_expires_at: Date | null;
  created_at: Date;
}

const MAJOR_PLANS: Record<string, { labelAr: string; requiredCredits: number; coreCodes: string[] }> = {
  SE: { labelAr: 'هندسة البرمجيات', requiredCredits: 18, coreCodes: ['CS101', 'MATH101', 'CS102', 'CS201'] },
  AI: { labelAr: 'الذكاء الاصطناعي', requiredCredits: 18, coreCodes: ['CS101', 'MATH101', 'STAT201', 'CS201'] },
  NET: { labelAr: 'الشبكات والنظم', requiredCredits: 18, coreCodes: ['CS101', 'MATH101', 'CS102', 'STAT201'] },
};

@Injectable()
export class WaitlistService {
  constructor(
    private readonly mongo: MongoService,
    private readonly notifications: NotificationsService,
  ) {}

  async joinWaitlist(user: PublicUser, body: { sectionId?: unknown }) {
    if (user.role !== 'ACT-03') {
      throw new ForbiddenException('قائمة الانتظار متاحة للطالب الحالي (ACT-03) فقط.');
    }
    const sectionId = typeof body.sectionId === 'string' ? body.sectionId.trim() : '';
    const db = await this.mongo.getDb();
    const sec = await db.collection<{ section_id: string; course_code: string; capacity: number; enrolled_count: number }>('course_sections').findOne({ section_id: sectionId });
    if (!sec) throw new NotFoundException('الشعبة غير موجودة.');

    const existing = await db.collection<WaitlistDoc>('section_waitlists').findOne({
      section_id: sectionId,
      student_user_id: user.userId,
      status: { $in: ['WAITING', 'OFFERED'] },
    });
    if (existing) throw new ConflictException('أنت مسجّل مسبقاً في قائمة الانتظار لهذه الشعبة.');

    const now = new Date();
    const waitlistId = `wl-${randomUUID().slice(0, 8)}`;
    await db.collection<WaitlistDoc>('section_waitlists').insertOne({
      waitlist_id: waitlistId,
      section_id: sectionId,
      course_code: sec.course_code,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      status: 'WAITING',
      offer_expires_at: null,
      created_at: now,
    });
    return { waitlistId, ...(await this.getMyWaitlist(user)) };
  }

  async getMyWaitlist(user: PublicUser) {
    const db = await this.mongo.getDb();
    const mine = await db
      .collection<WaitlistDoc>('section_waitlists')
      .find({ student_user_id: user.userId, status: { $in: ['WAITING', 'OFFERED', 'CONFIRMED'] } })
      .sort({ created_at: -1 })
      .toArray();

    const items = await Promise.all(
      mine.map(async (w) => {
        const ahead = await db.collection<WaitlistDoc>('section_waitlists').countDocuments({
          section_id: w.section_id,
          status: 'WAITING',
          created_at: { $lt: w.created_at },
        });
        return {
          waitlistId: w.waitlist_id,
          sectionId: w.section_id,
          courseCode: w.course_code,
          status: w.status,
          position: w.status === 'WAITING' ? ahead + 1 : 0,
          offerExpiresAt: w.offer_expires_at,
          createdAt: w.created_at,
        };
      }),
    );
    return { waitlist: items };
  }

  async bumpNext(actor: PublicUser, sectionId: string) {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('ترقية قائمة الانتظار محصورة بموظفي الإدارة.');
    }
    const db = await this.mongo.getDb();
    const next = await db
      .collection<WaitlistDoc>('section_waitlists')
      .find({ section_id: sectionId, status: 'WAITING' })
      .sort({ created_at: 1 })
      .limit(1)
      .toArray();
    if (next.length === 0) {
      return { offered: false, messageAr: 'لا يوجد طلاب في قائمة الانتظار لهذه الشعبة.' };
    }
    const target = next[0];
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.collection<WaitlistDoc>('section_waitlists').updateOne(
      { waitlist_id: target.waitlist_id },
      { $set: { status: 'OFFERED', offer_expires_at: expiresAt } },
    );
    await this.notifications.pushToUser(
      target.student_user_id,
      `مقعد متاح في ${target.course_code}`,
      `توفّر مقعد في الشعبة ${sectionId}. يرجى تأكيد الحجز خلال 24 ساعة.`,
      'ACADEMIC',
    );
    return {
      offered: true,
      waitlistId: target.waitlist_id,
      studentNameAr: target.student_name_ar,
      offerExpiresAt: expiresAt,
    };
  }

  async confirmOffer(user: PublicUser, waitlistId: string) {
    const db = await this.mongo.getDb();
    const w = await db.collection<WaitlistDoc>('section_waitlists').findOne({ waitlist_id: waitlistId, student_user_id: user.userId });
    if (!w) throw new NotFoundException('سجل قائمة الانتظار غير موجود.');
    if (w.status !== 'OFFERED') throw new ConflictException('هذا الطلب ليس في حالة عرض متاح حالياً.');
    if (w.offer_expires_at && Date.now() > new Date(w.offer_expires_at).getTime()) {
      await db.collection<WaitlistDoc>('section_waitlists').updateOne({ waitlist_id: waitlistId }, { $set: { status: 'EXPIRED' } });
      throw new ConflictException('انتهت مهلة تأكيد المقعد.');
    }
    await db.collection<WaitlistDoc>('section_waitlists').updateOne({ waitlist_id: waitlistId }, { $set: { status: 'CONFIRMED' } });
    return { confirmed: true, ...(await this.getMyWaitlist(user)) };
  }

  // === Feature #4: Degree Audit & What-If Major Simulator ===
  async getDegreeAudit(user: PublicUser, majorCode = 'SE') {
    const majorKey = majorCode.toUpperCase() in MAJOR_PLANS ? majorCode.toUpperCase() : 'SE';
    const plan = MAJOR_PLANS[majorKey];
    const db = await this.mongo.getDb();
    const [courses, passedRows, enrollments] = await Promise.all([
      db.collection<{ course_code: string; title_ar: string; credits: number }>('courses').find({}).toArray(),
      db.collection<{ course_code: string }>('student_passed_courses').find({ user_id: user.userId }).toArray(),
      db.collection<{ course_code: string; status: string }>('course_enrollments').find({ user_id: user.userId, status: 'ENROLLED' }).toArray(),
    ]);
    const passedSet = new Set(passedRows.map((p) => p.course_code));
    const enrolledSet = new Set(enrollments.map((e) => e.course_code));
    const courseMap = new Map(courses.map((c) => [c.course_code, c]));

    const items = plan.coreCodes.map((code) => {
      const c = courseMap.get(code);
      const status = passedSet.has(code) ? 'COMPLETED' : enrolledSet.has(code) ? 'IN_PROGRESS' : 'REMAINING';
      return {
        courseCode: code,
        titleAr: c?.title_ar ?? code,
        credits: c?.credits ?? 3,
        status,
      };
    });

    const completedCredits = items.filter((i) => i.status === 'COMPLETED').reduce((s, i) => s + i.credits, 0);
    const inProgressCredits = items.filter((i) => i.status === 'IN_PROGRESS').reduce((s, i) => s + i.credits, 0);
    const totalPlanCredits = items.reduce((s, i) => s + i.credits, 0) || 1;

    return {
      selectedMajor: majorKey,
      selectedMajorLabelAr: plan.labelAr,
      availableMajors: Object.entries(MAJOR_PLANS).map(([code, p]) => ({ code, labelAr: p.labelAr })),
      completedCredits,
      inProgressCredits,
      remainingCredits: Math.max(0, totalPlanCredits - completedCredits - inProgressCredits),
      totalPlanCredits,
      progressPct: Math.min(100, Math.round((completedCredits / totalPlanCredits) * 100)),
      items,
    };
  }
}

@Controller('waitlist')
export class WaitlistController {
  constructor(
    private readonly auth: AuthService,
    private readonly service: WaitlistService,
  ) {}

  @Get('my')
  async my(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.getMyWaitlist(user);
  }

  @Post('join')
  @HttpCode(201)
  async join(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { sectionId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.joinWaitlist(user, body ?? {});
  }

  @Post('sections/:sectionId/bump')
  @HttpCode(200)
  async bump(
    @Headers('authorization') authorization: string | undefined,
    @Param('sectionId') sectionId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.bumpNext(user, sectionId);
  }

  @Post(':waitlistId/confirm')
  @HttpCode(200)
  async confirm(
    @Headers('authorization') authorization: string | undefined,
    @Param('waitlistId') waitlistId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.confirmOffer(user, waitlistId);
  }

  @Get('degree-audit')
  async degreeAudit(
    @Headers('authorization') authorization: string | undefined,
    @Query('major') major?: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.getDegreeAudit(user, major);
  }
}

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [WaitlistController],
  providers: [WaitlistService],
})
export class WaitlistModule {}
