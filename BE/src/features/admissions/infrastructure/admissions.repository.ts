import { Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongodb';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type {
  AdmissionApplicationDoc,
  ApplicationDocItemDoc,
  AuditLogDoc,
  CentralReferralDoc,
  InternalNoteDoc,
  OriginalVerificationDoc,
  ServiceRequestDoc,
  VisibleReplyDoc,
} from '../domain/admissions.types.js';

@Injectable()
export class AdmissionsRepository {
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

  async findApplicationByUser(userId: string): Promise<AdmissionApplicationDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<AdmissionApplicationDoc>('admission_applications').findOne({
      applicant_user_id: userId,
    });
  }

  async findApplicationById(applicationId: string, session?: ClientSession): Promise<AdmissionApplicationDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<AdmissionApplicationDoc>('admission_applications').findOne(
      { application_id: applicationId },
      { session },
    );
  }

  async listApplications(): Promise<AdmissionApplicationDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<AdmissionApplicationDoc>('admission_applications')
      .find({})
      .sort({ updated_at: -1 })
      .toArray();
  }

  async findReferralById(referralId: string): Promise<CentralReferralDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<CentralReferralDoc>('central_referrals').findOne({ referral_id: referralId });
  }

  async findRequestById(requestId: string, session?: ClientSession): Promise<ServiceRequestDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<ServiceRequestDoc>('service_requests').findOne({ request_id: requestId }, { session });
  }

  async listDocItems(applicationId: string, session?: ClientSession): Promise<ApplicationDocItemDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<ApplicationDocItemDoc>('application_doc_items')
      .find({ application_id: applicationId }, { session })
      .sort({ doc_code: 1 })
      .toArray();
  }

  async findDocItem(applicationId: string, itemId: string): Promise<ApplicationDocItemDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<ApplicationDocItemDoc>('application_doc_items').findOne({
      application_id: applicationId,
      app_doc_item_id: itemId,
    });
  }

  async updateDocItem(itemId: string, update: Partial<ApplicationDocItemDoc>): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<ApplicationDocItemDoc>('application_doc_items').updateOne(
      { app_doc_item_id: itemId },
      { $set: update },
    );
  }

  async updateApplication(
    applicationId: string,
    update: Partial<AdmissionApplicationDoc>,
    session?: ClientSession,
  ): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<AdmissionApplicationDoc>('admission_applications').updateOne(
      { application_id: applicationId },
      { $set: update },
      { session },
    );
  }

  async updateServiceRequest(
    requestId: string,
    update: Partial<ServiceRequestDoc>,
    session?: ClientSession,
  ): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<ServiceRequestDoc>('service_requests').updateOne(
      { request_id: requestId },
      { $set: update },
      { session },
    );
  }

  async insertVerification(doc: OriginalVerificationDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<OriginalVerificationDoc>('original_doc_verifications').insertOne(doc);
  }

  async listVerifications(applicationId: string): Promise<OriginalVerificationDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<OriginalVerificationDoc>('original_doc_verifications')
      .find({ application_id: applicationId })
      .sort({ verified_at: -1 })
      .toArray();
  }

  async insertVisibleReply(doc: VisibleReplyDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<VisibleReplyDoc>('request_visible_replies').insertOne(doc);
  }

  async listVisibleReplies(requestId: string): Promise<VisibleReplyDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<VisibleReplyDoc>('request_visible_replies')
      .find({ request_id: requestId })
      .sort({ created_at: 1 })
      .toArray();
  }

  async insertInternalNote(doc: InternalNoteDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<InternalNoteDoc>('request_internal_notes').insertOne(doc);
  }

  async listInternalNotes(requestId: string): Promise<InternalNoteDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<InternalNoteDoc>('request_internal_notes')
      .find({ request_id: requestId })
      .sort({ created_at: 1 })
      .toArray();
  }

  async appendAudit(entry: AuditLogDoc, session?: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<AuditLogDoc>('audit_logs').insertOne(entry, { session });
  }

  async listAuditForApplication(applicationId: string): Promise<AuditLogDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<AuditLogDoc>('audit_logs')
      .find({ entity_id: applicationId })
      .sort({ created_at: -1 })
      .limit(30)
      .toArray();
  }

  async promoteStudentAccount(userId: string, session: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection('user_accounts').updateOne(
      { user_id: userId },
      { $set: { primary_actor_role: 'ACT-03' }, $inc: { session_version: 1 } },
      { session },
    );
  }

  async markReferralEnrolled(referralId: string, session: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<CentralReferralDoc>('central_referrals').updateOne(
      { referral_id: referralId },
      { $set: { status: 'ENROLLED' } },
      { session },
    );
  }
}
