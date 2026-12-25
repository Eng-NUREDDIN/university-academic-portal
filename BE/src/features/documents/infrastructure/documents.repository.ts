import { Injectable } from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import type { DocumentRequestDoc } from '../domain/documents.types.js';

@Injectable()
export class DocumentsRepository {
  constructor(private readonly mongo: MongoService) {}

  async listByRequester(userId: string): Promise<DocumentRequestDoc[]> {
    const db = await this.mongo.getDb();
    return db
      .collection<DocumentRequestDoc>('document_requests')
      .find({ requester_user_id: userId })
      .sort({ created_at: -1 })
      .toArray();
  }

  async listAll(): Promise<DocumentRequestDoc[]> {
    const db = await this.mongo.getDb();
    return db.collection<DocumentRequestDoc>('document_requests').find({}).sort({ created_at: -1 }).toArray();
  }

  async findById(docRequestId: string): Promise<DocumentRequestDoc | null> {
    const db = await this.mongo.getDb();
    return db.collection<DocumentRequestDoc>('document_requests').findOne({ doc_request_id: docRequestId });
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

  async insertDocumentRequest(doc: DocumentRequestDoc): Promise<void> {
    const db = await this.mongo.getDb();
    await db.collection<DocumentRequestDoc>('document_requests').insertOne(doc);
  }

  async updateDocumentRequest(docRequestId: string, update: Partial<DocumentRequestDoc>): Promise<void> {
    const db = await this.mongo.getDb();
    await db
      .collection<DocumentRequestDoc>('document_requests')
      .updateOne({ doc_request_id: docRequestId }, { $set: update });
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
