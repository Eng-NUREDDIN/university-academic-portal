import { Injectable } from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import { MANAGEMENT_PORTAL_ROLES, type UserAccountDoc } from '../../auth/domain/auth.types.js';
import type { ChatAttachmentDoc, ChatConversationDoc, ChatMessageDoc } from '../domain/chat.types.js';

@Injectable()
export class ChatRepository {
  constructor(private readonly mongo: MongoService) {}

  async listStaffDirectory(): Promise<UserAccountDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<UserAccountDoc>('user_accounts')
      .find({
        primary_actor_role: { $in: [...MANAGEMENT_PORTAL_ROLES] },
        account_status: 'ACTIVE',
      })
      .sort({ display_name_ar: 1 })
      .toArray();
  }

  async findStaffById(userId: string): Promise<UserAccountDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<UserAccountDoc>('user_accounts').findOne({
      user_id: userId,
      primary_actor_role: { $in: [...MANAGEMENT_PORTAL_ROLES] },
      account_status: 'ACTIVE',
    });
  }

  async findConversationByParticipantKey(key: string): Promise<ChatConversationDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<ChatConversationDoc>('chat_conversations').findOne({ participant_key: key });
  }

  async findConversationById(conversationId: string): Promise<ChatConversationDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<ChatConversationDoc>('chat_conversations').findOne({ conversation_id: conversationId });
  }

  async insertConversation(doc: ChatConversationDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<ChatConversationDoc>('chat_conversations').insertOne(doc);
  }

  async listConversationsForUser(userId: string): Promise<ChatConversationDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<ChatConversationDoc>('chat_conversations')
      .find({ participant_ids: userId })
      .sort({ last_message_at: -1, created_at: -1 })
      .toArray();
  }

  async updateConversationPreview(conversationId: string, preview: string, at: Date): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<ChatConversationDoc>('chat_conversations').updateOne(
      { conversation_id: conversationId },
      { $set: { last_message_preview: preview, last_message_at: at } },
    );
  }

  async insertMessage(doc: ChatMessageDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<ChatMessageDoc>('chat_messages').insertOne(doc);
  }

  async listMessagesSince(conversationId: string, since: Date): Promise<ChatMessageDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<ChatMessageDoc>('chat_messages')
      .find({ conversation_id: conversationId, created_at: { $gte: since } })
      .sort({ created_at: 1 })
      .limit(200)
      .toArray();
  }

  async insertAttachment(doc: ChatAttachmentDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<ChatAttachmentDoc>('chat_attachments').insertOne(doc);
  }

  async findAttachmentById(attachmentId: string): Promise<ChatAttachmentDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<ChatAttachmentDoc>('chat_attachments').findOne({ attachment_id: attachmentId });
  }
}
