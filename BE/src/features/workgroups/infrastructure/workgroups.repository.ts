import { Injectable } from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type { WorkgroupDoc, WorkgroupJoinRequestDoc, WorkgroupMember } from '../domain/workgroups.types.js';

@Injectable()
export class WorkgroupsRepository {
  constructor(private readonly mongo: MongoService) {}

  async listGroups(sectionId?: string): Promise<WorkgroupDoc[]> {
    const db = await this.mongo.getDb();
    const filter = sectionId ? { section_id: sectionId } : {};
    return db.collection<WorkgroupDoc>('workgroups').find(filter).sort({ created_at: 1 }).toArray();
  }

  async findGroup(workgroupId: string): Promise<WorkgroupDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<WorkgroupDoc>('workgroups').findOne({ workgroup_id: workgroupId });
  }

  async insertGroup(doc: WorkgroupDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<WorkgroupDoc>('workgroups').insertOne(doc);
  }

  async addMember(workgroupId: string, member: WorkgroupMember): Promise<boolean> {
    const db = await this.mongo.getDb();
    const res = await db.collection<WorkgroupDoc>('workgroups').updateOne(
      {
        workgroup_id: workgroupId,
        'members.user_id': { $ne: member.user_id },
        $expr: { $lt: [{ $size: '$members' }, '$max_members'] },
      },
      { $push: { members: member } },
    );
    return res.matchedCount === 1;
  }

  async removeMember(workgroupId: string, userId: string): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<WorkgroupDoc>('workgroups').updateOne(
      { workgroup_id: workgroupId },
      { $pull: { members: { user_id: userId } } },
    );
  }

  async setCoordinator(workgroupId: string, coordinatorUserId: string | null): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<WorkgroupDoc>('workgroups').updateOne(
      { workgroup_id: workgroupId },
      { $set: { coordinator_user_id: coordinatorUserId } },
    );
  }

  async listJoinRequests(workgroupIds?: string[]): Promise<WorkgroupJoinRequestDoc[]> {
    const db = await this.mongo.getDb();
    const filter = workgroupIds ? { workgroup_id: { $in: workgroupIds } } : {};
    return db.collection<WorkgroupJoinRequestDoc>('workgroup_join_requests').find(filter).sort({ created_at: -1 }).toArray();
  }

  async findJoinRequest(joinRequestId: string): Promise<WorkgroupJoinRequestDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<WorkgroupJoinRequestDoc>('workgroup_join_requests').findOne({ join_request_id: joinRequestId });
  }

  async findPendingJoinRequest(workgroupId: string, studentUserId: string): Promise<WorkgroupJoinRequestDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<WorkgroupJoinRequestDoc>('workgroup_join_requests').findOne({
      workgroup_id: workgroupId,
      student_user_id: studentUserId,
      status: 'PENDING',
    });
  }

  async insertJoinRequest(doc: WorkgroupJoinRequestDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<WorkgroupJoinRequestDoc>('workgroup_join_requests').insertOne(doc);
  }

  async updateJoinRequest(
    joinRequestId: string,
    update: Partial<Pick<WorkgroupJoinRequestDoc, 'status' | 'decided_by_user_id' | 'decided_at' | 'note_ar'>>,
  ): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<WorkgroupJoinRequestDoc>('workgroup_join_requests').updateOne(
      { join_request_id: joinRequestId },
      { $set: update },
    );
  }

  async findUserById(userId: string): Promise<{ user_id: string; display_name_ar: string; primary_actor_role: string } | null> {
    const db = await this.mongo.getDb();
    return db
      .collection<{ user_id: string; display_name_ar: string; primary_actor_role: string }>('user_accounts')
      .findOne({ user_id: userId });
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
