import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Db, MongoClient } from 'mongodb';
import { loadRuntimeConfig } from '../config/runtime-config.js';

@Injectable()
export class MongoService implements OnModuleDestroy {
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private connecting: Promise<Db> | null = null;
  private readonly uri: string;

  constructor() {
    this.uri = loadRuntimeConfig().mongodbUri;
  }

  isConfigured(): boolean {
    return this.uri.length > 0;
  }

  async getDb(): Promise<Db> {
    if (!this.uri) {
      throw new Error('MONGODB_URI is not configured');
    }
    if (this.db) {
      return this.db;
    }
    if (!this.connecting) {
      this.connecting = (async () => {
        const client = new MongoClient(this.uri, {
          serverSelectionTimeoutMS: 5000,
        });
        await client.connect();
        this.client = client;
        const db = client.db();
        await this.ensureCoreIndexes(db);
        this.db = db;
        return db;
      })().finally(() => {
        this.connecting = null;
      });
    }
    return this.connecting;
  }

  async ping(): Promise<{ connected: boolean; version?: string; replicaSet?: string | null }> {
    if (!this.uri) {
      return { connected: false };
    }
    const db = await this.getDb();
    const buildInfo = await db.admin().command({ buildInfo: 1 });
    const hello = await db.admin().command({ hello: 1 });
    return {
      connected: true,
      version: typeof buildInfo.version === 'string' ? buildInfo.version : undefined,
      replicaSet: typeof hello.setName === 'string' ? hello.setName : null,
    };
  }

  private async ensureCoreIndexes(db: Db): Promise<void> {
    await Promise.all([
      db.collection('user_accounts').createIndex({ username: 1 }, { unique: true, name: 'uk_user_username' }),
      db.collection('user_accounts').createIndex({ email: 1 }, { unique: true, name: 'uk_user_email' }),
      db.collection('auth_sessions').createIndex({ token_hash: 1 }, { unique: true, name: 'uk_session_token_hash' }),
      db.collection('auth_sessions').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0, name: 'ttl_session_expires' }),
      db.collection('auth_sessions').createIndex({ user_id: 1 }, { name: 'idx_session_user' }),
      db.collection('service_requests').createIndex({ request_no: 1 }, { unique: true, name: 'uk_request_no' }),
      db.collection('admission_applications').createIndex({ application_id: 1 }, { unique: true, name: 'uk_app_id' }),
      db.collection('admission_applications').createIndex({ applicant_user_id: 1 }, { unique: true, name: 'uk_app_applicant' }),
      db.collection('application_doc_items').createIndex({ application_id: 1, doc_code: 1 }, { unique: true, name: 'uk_app_doc_code' }),
      db.collection('courses').createIndex({ course_code: 1 }, { unique: true, name: 'uk_course_code' }),
      db.collection('course_sections').createIndex({ section_id: 1 }, { unique: true, name: 'uk_section_id' }),
      db.collection('course_sections').createIndex({ term_id: 1, course_code: 1 }, { name: 'idx_section_term_course' }),
      db.collection('course_enrollments').createIndex(
        { term_id: 1, user_id: 1, course_code: 1 },
        {
          unique: true,
          partialFilterExpression: { status: 'ENROLLED' },
          name: 'uk_active_enrollment_per_course',
        },
      ),
      db.collection('idempotency_keys').createIndex(
        { key: 1, user_id: 1, operation: 1 },
        { unique: true, name: 'uk_idempotency_key_user_op' },
      ),
      db.collection('workgroups').createIndex({ workgroup_id: 1 }, { unique: true, name: 'uk_workgroup_id' }),
      db.collection('workgroup_join_requests').createIndex({ join_request_id: 1 }, { unique: true, name: 'uk_wg_join_req_id' }),
      db.collection('student_grades').createIndex({ grade_id: 1 }, { unique: true, name: 'uk_grade_id' }),
      db.collection('grade_objections').createIndex({ objection_id: 1 }, { unique: true, name: 'uk_objection_id' }),
      db.collection('document_requests').createIndex({ doc_request_id: 1 }, { unique: true, name: 'uk_doc_request_id' }),
      db.collection('chat_conversations').createIndex({ conversation_id: 1 }, { unique: true, name: 'uk_chat_conv_id' }),
      db.collection('chat_conversations').createIndex({ participant_key: 1 }, { unique: true, name: 'uk_chat_participant_key' }),
      db.collection('chat_messages').createIndex({ message_id: 1 }, { unique: true, name: 'uk_chat_msg_id' }),
      db.collection('chat_messages').createIndex({ conversation_id: 1, created_at: 1 }, { name: 'idx_chat_msg_conv_time' }),
      db.collection('chat_messages').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0, name: 'ttl_chat_messages_8_months' }),
      db.collection('chat_attachments').createIndex({ attachment_id: 1 }, { unique: true, name: 'uk_chat_attach_id' }),
      db.collection('lab_group_configs').createIndex({ course_code: 1 }, { unique: true, name: 'uk_lab_cfg_course' }),
      db.collection('lab_groups').createIndex({ group_id: 1 }, { unique: true, name: 'uk_lab_group_id' }),
      db.collection('lab_group_members').createIndex({ membership_id: 1 }, { unique: true, name: 'uk_lab_member_id' }),
      db.collection('lab_group_members').createIndex(
        { course_code: 1, student_user_id: 1 },
        {
          unique: true,
          partialFilterExpression: { status: 'JOINED' },
          name: 'uk_lab_one_joined_per_course',
        },
      ),
      db.collection('lab_transfer_requests').createIndex({ transfer_id: 1 }, { unique: true, name: 'uk_lab_transfer_id' }),
      db.collection('notifications').createIndex({ notification_id: 1 }, { unique: true, name: 'uk_notif_id' }),
      db.collection('notifications').createIndex({ user_id: 1, created_at: -1 }, { name: 'idx_notif_user_time' }),
      db.collection('document_verifications').createIndex({ verify_code: 1 }, { unique: true, name: 'uk_doc_verify_code' }),
      db.collection('graduation_clearances').createIndex({ student_user_id: 1 }, { unique: true, name: 'uk_grad_clearance_student' }),
      db.collection('section_waitlists').createIndex({ waitlist_id: 1 }, { unique: true, name: 'uk_waitlist_id' }),
      db.collection('attendance_sessions').createIndex({ session_id: 1 }, { unique: true, name: 'uk_att_session_id' }),
      db.collection('attendance_records').createIndex({ session_id: 1, student_user_id: 1 }, { unique: true, name: 'uk_att_session_student' }),
      db.collection('excuse_petitions').createIndex({ excuse_id: 1 }, { unique: true, name: 'uk_excuse_id' }),
      db.collection('exam_schedules').createIndex({ exam_id: 1 }, { unique: true, name: 'uk_exam_id' }),
      db.collection('office_hour_slots').createIndex({ slot_id: 1 }, { unique: true, name: 'uk_office_slot_id' }),
      db.collection('early_alerts').createIndex({ alert_id: 1 }, { unique: true, name: 'uk_early_alert_id' }),
    ]);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.db = null;
    }
  }
}
