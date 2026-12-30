import { Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongodb';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type {
  LabGroupConfigDoc,
  LabGroupDoc,
  LabGroupMemberDoc,
  LabTransferRequestDoc,
} from '../domain/lab-groups.types.js';

@Injectable()
export class LabGroupsRepository {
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

  async listConfigs(onlyPublished = false): Promise<LabGroupConfigDoc[]> {
    const db = await this.mongo.getDb();
    const filter = onlyPublished ? { has_lab: true, published: true } : { has_lab: true };
    return db.collection<LabGroupConfigDoc>('lab_group_configs').find(filter).sort({ course_code: 1 }).toArray();
  }

  async findConfig(courseCode: string, session?: ClientSession): Promise<LabGroupConfigDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<LabGroupConfigDoc>('lab_group_configs').findOne({ course_code: courseCode }, { session });
  }

  async upsertConfig(doc: LabGroupConfigDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db
      .collection<LabGroupConfigDoc>('lab_group_configs')
      .updateOne({ course_code: doc.course_code }, { $set: doc }, { upsert: true });
  }

  async listGroups(courseCode: string, session?: ClientSession): Promise<LabGroupDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<LabGroupDoc>('lab_groups')
      .find({ course_code: courseCode }, { session })
      .sort({ created_at: 1 })
      .toArray();
  }

  async findGroup(groupId: string, session?: ClientSession): Promise<LabGroupDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<LabGroupDoc>('lab_groups').findOne({ group_id: groupId }, { session });
  }

  async insertGroup(doc: LabGroupDoc, session?: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<LabGroupDoc>('lab_groups').insertOne(doc, { session });
  }

  async updateGroup(groupId: string, update: Partial<LabGroupDoc>, session?: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<LabGroupDoc>('lab_groups').updateOne({ group_id: groupId }, { $set: update }, { session });
  }

  async listMembersByCourse(courseCode: string, session?: ClientSession): Promise<LabGroupMemberDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<LabGroupMemberDoc>('lab_group_members')
      .find({ course_code: courseCode }, { session })
      .sort({ created_at: 1 })
      .toArray();
  }

  async listMembersByGroup(groupId: string, session?: ClientSession): Promise<LabGroupMemberDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<LabGroupMemberDoc>('lab_group_members')
      .find({ group_id: groupId }, { session })
      .sort({ created_at: 1 })
      .toArray();
  }

  async findMembership(membershipId: string, session?: ClientSession): Promise<LabGroupMemberDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<LabGroupMemberDoc>('lab_group_members').findOne({ membership_id: membershipId }, { session });
  }

  async findActiveJoined(
    courseCode: string,
    studentUserId: string,
    session?: ClientSession,
  ): Promise<LabGroupMemberDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<LabGroupMemberDoc>('lab_group_members').findOne(
      { course_code: courseCode, student_user_id: studentUserId, status: { $in: ['JOINED', 'LOCKED'] } },
      { session },
    );
  }

  async findPendingForGroupAndStudent(
    groupId: string,
    studentUserId: string,
    session?: ClientSession,
  ): Promise<LabGroupMemberDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<LabGroupMemberDoc>('lab_group_members').findOne(
      { group_id: groupId, student_user_id: studentUserId, status: { $in: ['INVITED', 'PENDING_JOIN', 'JOINED', 'LOCKED'] } },
      { session },
    );
  }

  async insertMember(doc: LabGroupMemberDoc, session?: ClientSession): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<LabGroupMemberDoc>('lab_group_members').insertOne(doc, { session });
  }

  async updateMember(
    membershipId: string,
    update: Partial<LabGroupMemberDoc>,
    session?: ClientSession,
  ): Promise<void> {
    const db = await this.mongo.getDb();
    await db
      .collection<LabGroupMemberDoc>('lab_group_members')
      .updateOne({ membership_id: membershipId }, { $set: update }, { session });
  }

  async autoCancelOtherPending(
    courseCode: string,
    studentUserId: string,
    keepMembershipId: string,
    session: ClientSession,
  ): Promise<number> {
    const db = await this.mongo.getDb();
    const res = await db.collection<LabGroupMemberDoc>('lab_group_members').updateMany(
      {
        course_code: courseCode,
        student_user_id: studentUserId,
        membership_id: { $ne: keepMembershipId },
        status: { $in: ['INVITED', 'PENDING_JOIN'] },
      },
      {
        $set: {
          status: 'CANCELLED_AUTO',
          note_ar: 'أُلغي تلقائياً لقبول الطالب الانضمام إلى مجموعة أخرى.',
          updated_at: new Date(),
        },
      },
      { session },
    );
    return res.modifiedCount;
  }

  async listStudents(): Promise<Array<{ user_id: string; username: string; display_name_ar: string }>> {
    const db = await this.mongo.getDb();
    return db
      .collection<{ user_id: string; username: string; display_name_ar: string; primary_actor_role: string }>('user_accounts')
      .find({ primary_actor_role: 'ACT-03', account_status: 'ACTIVE' })
      .sort({ display_name_ar: 1 })
      .toArray();
  }

  async findStudentById(userId: string): Promise<{ user_id: string; display_name_ar: string } | null> {
    const db = await this.mongo.getDb();
    return db
      .collection<{ user_id: string; display_name_ar: string }>('user_accounts')
      .findOne({ user_id: userId, primary_actor_role: 'ACT-03', account_status: 'ACTIVE' });
  }

  async listTransfers(courseCode: string): Promise<LabTransferRequestDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<LabTransferRequestDoc>('lab_transfer_requests')
      .find({ course_code: courseCode })
      .sort({ created_at: -1 })
      .toArray();
  }

  async findTransfer(transferId: string): Promise<LabTransferRequestDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<LabTransferRequestDoc>('lab_transfer_requests').findOne({ transfer_id: transferId });
  }

  async insertTransfer(doc: LabTransferRequestDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<LabTransferRequestDoc>('lab_transfer_requests').insertOne(doc);
  }

  async updateTransfer(transferId: string, update: Partial<LabTransferRequestDoc>): Promise<void> {
    const db = await this.mongo.getDb();
    await db
      .collection<LabTransferRequestDoc>('lab_transfer_requests')
      .updateOne({ transfer_id: transferId }, { $set: update });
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
