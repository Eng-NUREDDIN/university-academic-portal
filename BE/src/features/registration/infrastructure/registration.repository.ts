import { Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongodb';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type {
  AcademicTermDoc,
  CourseDoc,
  CourseEnrollmentDoc,
  CourseSectionDoc,
  IdempotencyRecordDoc,
  PassedCourseDoc,
} from '../domain/registration.types.js';

@Injectable()
export class RegistrationRepository {
  constructor(private readonly mongo: MongoService) {}

  async withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
    const db = await this.mongo.getDb();
    const session = db.client.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async findActiveTerm(session?: ClientSession): Promise<AcademicTermDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<AcademicTermDoc>('academic_terms').findOne({ is_active: true }, { session });
  }

  async updateTermWindows(
    termId: string,
    update: Partial<Pick<AcademicTermDoc, 'registration_window_open' | 'add_drop_window_open' | 'max_credits'>>,
  ): Promise<AcademicTermDoc | null> {
    const db = await this.mongo.getDb();
    await db.collection<AcademicTermDoc>('academic_terms').updateOne(
      { term_id: termId },
      { $set: update },
    );
    return db.collection<AcademicTermDoc>('academic_terms').findOne({ term_id: termId });
  }

  async listCourses(session?: ClientSession): Promise<CourseDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<CourseDoc>('courses')
      .find({}, { session })
      .sort({ year_level: 1, course_code: 1 })
      .toArray();
  }

  async findCourseByCode(courseCode: string, session?: ClientSession): Promise<CourseDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<CourseDoc>('courses').findOne({ course_code: courseCode }, { session });
  }

  async listSectionsByTerm(termId: string, session?: ClientSession): Promise<CourseSectionDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<CourseSectionDoc>('course_sections')
      .find({ term_id: termId }, { session })
      .sort({ course_code: 1, section_label: 1 })
      .toArray();
  }

  async findSectionById(sectionId: string, session?: ClientSession): Promise<CourseSectionDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<CourseSectionDoc>('course_sections').findOne({ section_id: sectionId }, { session });
  }

  async tryReserveSeat(sectionId: string, session: ClientSession): Promise<boolean> {
    const db = await this.mongo.getDb();
    const res = await db.collection<CourseSectionDoc>('course_sections').updateOne(
      {
        section_id: sectionId,
        status: 'OPEN',
        $expr: { $lt: ['$enrolled_count', '$capacity'] },
      },
      { $inc: { enrolled_count: 1 } },
      { session },
    );
    return res.matchedCount === 1;
  }

  async releaseSeat(sectionId: string, session: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<CourseSectionDoc>('course_sections').updateOne(
      { section_id: sectionId, enrolled_count: { $gt: 0 } },
      { $inc: { enrolled_count: -1 } },
      { session },
    );
  }

  async updateSectionConfig(
    sectionId: string,
    update: Partial<Pick<CourseSectionDoc, 'capacity' | 'status'>>,
  ): Promise<CourseSectionDoc | null> {
    const db = await this.mongo.getDb();
    await db.collection<CourseSectionDoc>('course_sections').updateOne(
      { section_id: sectionId },
      { $set: update },
    );
    return db.collection<CourseSectionDoc>('course_sections').findOne({ section_id: sectionId });
  }

  async listPassedCourseCodes(userId: string, session?: ClientSession): Promise<string[]> {
    const db = await this.mongo.getDb();
    const rows = await db
      .collection<PassedCourseDoc>('student_passed_courses')
      .find({ user_id: userId }, { session })
      .toArray();
    return rows.map((r) => r.course_code);
  }

  async listActiveEnrollments(
    termId: string,
    userId: string,
    session?: ClientSession,
  ): Promise<CourseEnrollmentDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<CourseEnrollmentDoc>('course_enrollments')
      .find({ term_id: termId, user_id: userId, status: 'ENROLLED' }, { session })
      .toArray();
  }

  async findEnrollmentById(
    enrollmentId: string,
    userId: string,
    session?: ClientSession,
  ): Promise<CourseEnrollmentDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<CourseEnrollmentDoc>('course_enrollments').findOne(
      { enrollment_id: enrollmentId, user_id: userId, status: 'ENROLLED' },
      { session },
    );
  }

  async insertEnrollment(doc: CourseEnrollmentDoc, session: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<CourseEnrollmentDoc>('course_enrollments').insertOne(doc, { session });
  }

  async markEnrollmentDropped(enrollmentId: string, session: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<CourseEnrollmentDoc>('course_enrollments').updateOne(
      { enrollment_id: enrollmentId },
      { $set: { status: 'DROPPED', updated_at: new Date() } },
      { session },
    );
  }

  async switchEnrollmentSection(
    enrollmentId: string,
    targetSectionId: string,
    session: ClientSession,
  ): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<CourseEnrollmentDoc>('course_enrollments').updateOne(
      { enrollment_id: enrollmentId },
      {
        $set: { section_id: targetSectionId, updated_at: new Date() },
        $inc: { swap_count: 1 },
      },
      { session },
    );
  }

  async findIdempotency(
    key: string,
    userId: string,
    operation: string,
    session?: ClientSession,
  ): Promise<IdempotencyRecordDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<IdempotencyRecordDoc>('idempotency_keys').findOne(
      { key, user_id: userId, operation },
      { session },
    );
  }

  async saveIdempotency(doc: IdempotencyRecordDoc, session: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<IdempotencyRecordDoc>('idempotency_keys').insertOne(doc, { session });
  }

  async appendAudit(
    entry: {
      audit_id: string;
      actor_user_id: string;
      actor_role: string;
      action: string;
      entity_type: string;
      entity_id: string;
      outcome: 'ALLOWED' | 'DENIED';
      summary_ar: string;
      created_at: Date;
    },
    session?: ClientSession,
  ): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection('audit_logs').insertOne(entry, { session });
  }
}
