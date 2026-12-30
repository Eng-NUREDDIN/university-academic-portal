import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MANAGEMENT_PORTAL_ROLES,
  ROLE_LABELS_AR,
  type PublicUser,
} from '../../auth/domain/auth.types.js';
import {
  ALLOWED_CHAT_MIME_TYPES,
  CHAT_MAX_FILE_BYTES,
  CHAT_RETENTION_DAYS,
  getEightMonthsAheadDate,
  getEightMonthsAgoDate,
  type ChatAttachmentMeta,
} from '../domain/chat.types.js';
import { ChatRepository } from '../infrastructure/chat.repository.js';

const UPLOAD_ROOT = resolve(process.cwd(), 'uploads', 'chat');

function sanitizeDisplayFileName(raw: string): string {
  return raw.replace(/[/\\?%*:|"<>]/g, '_').trim().slice(0, 120) || 'file';
}

@Injectable()
export class ChatService {
  constructor(private readonly repo: ChatRepository) {}

  private assertChatAllowed(user: PublicUser): void {
    // Hard barrier: NO chat for students EVER (ACT-02, ACT-03, ACT-04)
    if (!(MANAGEMENT_PORTAL_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException('المراسلات الداخلية محصورة بأعضاء الهيئة التدريسية والموظفين فقط؛ لا توجد محادثات للطلاب.');
    }
    if (!user.permissions.includes('STAFF_CHAT')) {
      throw new ForbiddenException('لا تملك صلاحية المراسلات الداخلية (STAFF_CHAT).');
    }
  }

  private participantKey(a: string, b: string): string {
    return [a, b].sort().join('::');
  }

  async getDirectory(user: PublicUser, query?: string) {
    this.assertChatAllowed(user);
    const q = (query ?? '').trim().toLowerCase();
    const allStaff = await this.repo.listStaffDirectory();
    const filtered = allStaff
      .filter((s) => s.user_id !== user.userId)
      .filter((s) => {
        if (!q) return true;
        return (
          s.display_name_ar.toLowerCase().includes(q) ||
          s.username.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          ROLE_LABELS_AR[s.primary_actor_role].toLowerCase().includes(q) ||
          (s.department_ar ?? '').toLowerCase().includes(q)
        );
      });

    return {
      retentionDays: CHAT_RETENTION_DAYS,
      retentionLabelAr: 'يُحتفظ بسجل المحادثات لآخر 8 أشهر تلقائياً',
      directory: filtered.map((s) => ({
        userId: s.user_id,
        username: s.username,
        displayNameAr: s.display_name_ar,
        departmentAr: s.department_ar ?? null,
        role: s.primary_actor_role,
        roleLabelAr: ROLE_LABELS_AR[s.primary_actor_role],
      })),
    };
  }

  async listConversations(user: PublicUser) {
    this.assertChatAllowed(user);
    const [convs, staff] = await Promise.all([
      this.repo.listConversationsForUser(user.userId),
      this.repo.listStaffDirectory(),
    ]);
    const staffMap = new Map(staff.map((s) => [s.user_id, s]));

    return {
      conversations: convs.map((c) => {
        const peerId = c.participant_ids[0] === user.userId ? c.participant_ids[1] : c.participant_ids[0];
        const peer = staffMap.get(peerId);
        return {
          conversationId: c.conversation_id,
          peer: {
            userId: peerId,
            displayNameAr: peer?.display_name_ar ?? peerId,
            role: peer?.primary_actor_role ?? '',
            roleLabelAr: peer ? ROLE_LABELS_AR[peer.primary_actor_role] : '',
            departmentAr: peer?.department_ar ?? null,
          },
          lastMessagePreview: c.last_message_preview,
          lastMessageAt: c.last_message_at,
        };
      }),
    };
  }

  async openOrCreateConversation(user: PublicUser, body: { peerUserId?: unknown }) {
    this.assertChatAllowed(user);
    const peerUserId = typeof body.peerUserId === 'string' ? body.peerUserId.trim() : '';
    if (!peerUserId) {
      throw new BadRequestException('معرّف الموظف أو المدرّس المستهدف مطلوب.');
    }
    if (peerUserId === user.userId) {
      throw new BadRequestException('لا يمكنك بدء محادثة مع حسابك الشخصي.');
    }

    const peer = await this.repo.findStaffById(peerUserId);
    if (!peer) {
      throw new ForbiddenException('يمكن المراسلة فقط مع حساب فعّال من الموظفين أو الهيئة التدريسية.');
    }

    const key = this.participantKey(user.userId, peerUserId);
    let conv = await this.repo.findConversationByParticipantKey(key);
    if (!conv) {
      const now = new Date();
      conv = {
        conversation_id: `conv-${randomUUID().slice(0, 8)}`,
        participant_key: key,
        participant_ids: [user.userId, peerUserId].sort() as [string, string],
        last_message_preview: null,
        last_message_at: null,
        created_at: now,
      };
      await this.repo.insertConversation(conv);
    }

    return this.getMessages(user, conv.conversation_id);
  }

  async getMessages(user: PublicUser, conversationId: string) {
    this.assertChatAllowed(user);
    const conv = await this.repo.findConversationById(conversationId);
    if (!conv) {
      throw new NotFoundException('المحادثة غير موجودة.');
    }
    if (!conv.participant_ids.includes(user.userId)) {
      throw new ForbiddenException('لا تملك صلاحية الاطلاع على هذه المحادثة.');
    }

    const cutoff = getEightMonthsAgoDate();
    const peerId = conv.participant_ids[0] === user.userId ? conv.participant_ids[1] : conv.participant_ids[0];
    const [messages, peer] = await Promise.all([
      this.repo.listMessagesSince(conversationId, cutoff),
      this.repo.findStaffById(peerId),
    ]);

    return {
      conversationId: conv.conversation_id,
      retentionDays: CHAT_RETENTION_DAYS,
      retentionCutoff: cutoff.toISOString(),
      peer: {
        userId: peerId,
        displayNameAr: peer?.display_name_ar ?? peerId,
        role: peer?.primary_actor_role ?? '',
        roleLabelAr: peer ? ROLE_LABELS_AR[peer.primary_actor_role] : '',
        departmentAr: peer?.department_ar ?? null,
      },
      messages: messages.map((m) => ({
        messageId: m.message_id,
        senderUserId: m.sender_user_id,
        senderNameAr: m.sender_name_ar,
        senderRole: m.sender_role,
        isMine: m.sender_user_id === user.userId,
        body: m.body,
        attachments: m.attachments.map((a) => ({
          attachmentId: a.attachment_id,
          fileName: a.file_name,
          mimeType: a.mime_type,
          sizeBytes: a.size_bytes,
          isImage: a.is_image,
        })),
        createdAt: m.created_at,
        expiresAt: m.expires_at,
      })),
    };
  }

  async sendMessage(
    user: PublicUser,
    conversationId: string,
    body: {
      body?: unknown;
      attachment?: { fileName?: unknown; mimeType?: unknown; dataBase64?: unknown };
    },
  ) {
    this.assertChatAllowed(user);
    const conv = await this.repo.findConversationById(conversationId);
    if (!conv) throw new NotFoundException('المحادثة غير موجودة.');
    if (!conv.participant_ids.includes(user.userId)) {
      throw new ForbiddenException('لا تملك صلاحية الإرسال داخل هذه المحادثة.');
    }

    const text = typeof body.body === 'string' ? body.body.trim() : '';
    const rawAttach = body.attachment;
    if (!text && !rawAttach) {
      throw new BadRequestException('يجب كتابة رسالة أو إرفاق ملف/صورة.');
    }

    const now = new Date();
    const expiresAt = getEightMonthsAheadDate(now);
    const attachments: ChatAttachmentMeta[] = [];

    if (rawAttach && typeof rawAttach === 'object') {
      const mimeType = typeof rawAttach.mimeType === 'string' ? rawAttach.mimeType.trim().toLowerCase() : '';
      const allowed = ALLOWED_CHAT_MIME_TYPES[mimeType];
      if (!allowed) {
        throw new BadRequestException(
          'نوع الملف غير مدعوم. يُسمح بالصور (PNG/JPG/WEBP/GIF) والمستندات (PDF/DOC/DOCX/XLS/XLSX/TXT/ZIP).',
        );
      }
      const dataBase64 = typeof rawAttach.dataBase64 === 'string' ? rawAttach.dataBase64.trim() : '';
      const cleanBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
      if (!cleanBase64) {
        throw new BadRequestException('محتوى المرفق غير صالح.');
      }
      const buf = Buffer.from(cleanBase64, 'base64');
      if (buf.length === 0 || buf.length > CHAT_MAX_FILE_BYTES) {
        throw new BadRequestException('حجم المرفق يجب أن يكون بين 1 بايت و10 ميغابايت.');
      }

      if (!existsSync(UPLOAD_ROOT)) {
        mkdirSync(UPLOAD_ROOT, { recursive: true });
      }
      const attachmentId = `att-${randomUUID().slice(0, 12)}`;
      const storagePath = join(UPLOAD_ROOT, `${attachmentId}.${allowed.ext}`);
      writeFileSync(storagePath, buf);

      const safeFileName = sanitizeDisplayFileName(
        typeof rawAttach.fileName === 'string' ? rawAttach.fileName : `attachment.${allowed.ext}`,
      );
      const meta: ChatAttachmentMeta = {
        attachment_id: attachmentId,
        file_name: safeFileName,
        mime_type: mimeType,
        size_bytes: buf.length,
        is_image: allowed.isImage,
      };
      attachments.push(meta);

      await this.repo.insertAttachment({
        ...meta,
        conversation_id: conversationId,
        uploader_user_id: user.userId,
        storage_path: storagePath,
        created_at: now,
        expires_at: expiresAt,
      });
    }

    const messageId = `msg-${randomUUID().slice(0, 10)}`;
    await this.repo.insertMessage({
      message_id: messageId,
      conversation_id: conversationId,
      sender_user_id: user.userId,
      sender_name_ar: user.displayNameAr,
      sender_role: user.role,
      body: text,
      attachments,
      created_at: now,
      expires_at: expiresAt,
    });

    const preview = text ? text.slice(0, 80) : `[مرفق: ${attachments[0]?.file_name ?? 'ملف'}]`;
    await this.repo.updateConversationPreview(conversationId, preview, now);

    return this.getMessages(user, conversationId);
  }

  async downloadAttachment(user: PublicUser, attachmentId: string) {
    this.assertChatAllowed(user);
    const meta = await this.repo.findAttachmentById(attachmentId);
    if (!meta) throw new NotFoundException('المرفق غير موجود.');
    const conv = await this.repo.findConversationById(meta.conversation_id);
    if (!conv || !conv.participant_ids.includes(user.userId)) {
      throw new ForbiddenException('لا تملك صلاحية تحميل هذا المرفق.');
    }
    if (!existsSync(meta.storage_path)) {
      throw new NotFoundException('ملف المرفق غير متوفر على الخادم.');
    }
    return {
      fileName: meta.file_name,
      mimeType: meta.mime_type,
      buffer: readFileSync(meta.storage_path),
    };
  }
}
