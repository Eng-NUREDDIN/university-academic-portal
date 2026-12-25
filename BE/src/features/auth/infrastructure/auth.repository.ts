import { Injectable } from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type { AuthSessionDoc, UserAccountDoc } from '../domain/auth.types.js';

@Injectable()
export class AuthRepository {
  constructor(private readonly mongo: MongoService) {}

  async findUserByUsername(username: string): Promise<UserAccountDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<UserAccountDoc>('user_accounts').findOne({
      username: username.trim().toLowerCase(),
    });
  }

  async findUserById(userId: string): Promise<UserAccountDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<UserAccountDoc>('user_accounts').findOne({ user_id: userId });
  }

  async createSession(session: AuthSessionDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<AuthSessionDoc>('auth_sessions').insertOne(session);
  }

  async findActiveSessionByTokenHash(tokenHash: string): Promise<AuthSessionDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<AuthSessionDoc>('auth_sessions').findOne({
      token_hash: tokenHash,
      revoked_at: null,
      expires_at: { $gt: new Date() },
    });
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<boolean> {
    const db = await this.mongo.getDb();
    const res = await db.collection<AuthSessionDoc>('auth_sessions').updateOne(
      { token_hash: tokenHash, revoked_at: null },
      { $set: { revoked_at: new Date() } },
    );
    return res.modifiedCount > 0;
  }
}
