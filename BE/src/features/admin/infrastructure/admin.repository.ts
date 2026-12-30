import { Injectable } from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import { MANAGEMENT_PORTAL_ROLES, type PermissionCode, type UserAccountDoc } from '../../auth/domain/auth.types.js';

@Injectable()
export class AdminRepository {
  constructor(private readonly mongo: MongoService) {}

  async listStaffUsers(): Promise<UserAccountDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<UserAccountDoc>('user_accounts')
      .find({ primary_actor_role: { $in: [...MANAGEMENT_PORTAL_ROLES] } })
      .sort({ created_at: 1 })
      .toArray();
  }

  async findUserById(userId: string): Promise<UserAccountDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<UserAccountDoc>('user_accounts').findOne({ user_id: userId });
  }

  async findByUsernameOrEmail(username: string, email: string): Promise<UserAccountDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<UserAccountDoc>('user_accounts').findOne({
      $or: [{ username }, { email }],
    });
  }

  async insertUser(doc: UserAccountDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<UserAccountDoc>('user_accounts').insertOne(doc);
  }

  async updateUserPermissions(userId: string, permissions: PermissionCode[]): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<UserAccountDoc>('user_accounts').updateOne(
      { user_id: userId },
      { $set: { permissions } },
    );
  }

  async updateUserStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED'): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<UserAccountDoc>('user_accounts').updateOne(
      { user_id: userId },
      {
        $set: { account_status: status },
        ...(status === 'SUSPENDED' ? { $inc: { session_version: 1 } } : {}),
      },
    );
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
