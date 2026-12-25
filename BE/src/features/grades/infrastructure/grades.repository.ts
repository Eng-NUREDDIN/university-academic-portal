import { Injectable } from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type { GradeObjectionDoc, StudentGradeDoc } from '../domain/grades.types.js';

@Injectable()
export class GradesRepository {
  constructor(private readonly mongo: MongoService) {}

  async listPublishedForStudent(studentUserId: string): Promise<StudentGradeDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<StudentGradeDoc>('student_grades')
      .find({ student_user_id: studentUserId, status: 'PUBLISHED' })
      .sort({ course_code: 1 })
      .toArray();
  }

  async listAllGrades(): Promise<StudentGradeDoc[]> {
    const db = await this.mongo.getDb();
    return db.collection<StudentGradeDoc>('student_grades').find({}).sort({ course_code: 1, student_name_ar: 1 }).toArray();
  }

  async findGradeById(gradeId: string): Promise<StudentGradeDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<StudentGradeDoc>('student_grades').findOne({ grade_id: gradeId });
  }

  async insertGrade(doc: StudentGradeDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<StudentGradeDoc>('student_grades').insertOne(doc);
  }

  async updateGrade(gradeId: string, update: Partial<StudentGradeDoc>): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<StudentGradeDoc>('student_grades').updateOne({ grade_id: gradeId }, { $set: update });
  }

  async insertServiceRequest(doc: {
    request_id: string;
    request_no: string;
    request_type: string;
    requester_user_id: string;
    status: string;
    is_reply_open: boolean;
    created_at: Date;
    updated_at: Date;
  }): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection('service_requests').insertOne(doc);
  }

  async updateServiceRequestStatus(requestId: string, status: string, isReplyOpen: boolean): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection('service_requests').updateOne(
      { request_id: requestId },
      { $set: { status, is_reply_open: isReplyOpen, updated_at: new Date() } },
    );
  }

  async insertObjection(doc: GradeObjectionDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<GradeObjectionDoc>('grade_objections').insertOne(doc);
  }

  async findObjectionById(objectionId: string): Promise<GradeObjectionDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<GradeObjectionDoc>('grade_objections').findOne({ objection_id: objectionId });
  }

  async listObjectionsForStudent(studentUserId: string): Promise<GradeObjectionDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<GradeObjectionDoc>('grade_objections')
      .find({ student_user_id: studentUserId })
      .sort({ created_at: -1 })
      .toArray();
  }

  async listAllObjections(): Promise<GradeObjectionDoc[]> {
    const db = await this.mongo.getDb();
    return db.collection<GradeObjectionDoc>('grade_objections').find({}).sort({ created_at: -1 }).toArray();
  }

  async updateObjection(objectionId: string, update: Partial<GradeObjectionDoc>): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<GradeObjectionDoc>('grade_objections').updateOne({ objection_id: objectionId }, { $set: update });
  }

  async insertInternalNote(doc: {
    note_id: string;
    request_id: string;
    author_user_id: string;
    author_name_ar: string;
    author_role: string;
    body: string;
    created_at: Date;
  }): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection('request_internal_notes').insertOne(doc);
  }

  async listInternalNotes(requestId: string) {
    const db = await this.mongo.getDb();
    return db.collection('request_internal_notes').find({ request_id: requestId }).sort({ created_at: 1 }).toArray();
  }

  async findUserById(userId: string): Promise<{ user_id: string; display_name_ar: string } | null> {
    const db = await this.mongo.getDb();
    return db.collection<{ user_id: string; display_name_ar: string }>('user_accounts').findOne({ user_id: userId });
  }

  async appendAudit(entry: {
    audit_id: string;
    actor_user_id: string;
    actor_role: string;
    action: string;
    entity_type: string;
    entity_id: string;
    outcome: 'ALLOWED' | 'DENIED';
    summary_ar: string;
    created_at: Date;
  }): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection('audit_logs').insertOne(entry);
  }
}
