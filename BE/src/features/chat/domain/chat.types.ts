export interface ChatConversationDoc {
  conversation_id: string;
  participant_key: string;
  participant_ids: [string, string];
  last_message_preview: string | null;
  last_message_at: Date | null;
  created_at: Date;
}

export interface ChatAttachmentMeta {
  attachment_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  is_image: boolean;
}

export interface ChatMessageDoc {
  message_id: string;
  conversation_id: string;
  sender_user_id: string;
  sender_name_ar: string;
  sender_role: string;
  body: string;
  attachments: ChatAttachmentMeta[];
  created_at: Date;
  expires_at: Date;
}

export interface ChatAttachmentDoc extends ChatAttachmentMeta {
  conversation_id: string;
  uploader_user_id: string;
  storage_path: string;
  created_at: Date;
  expires_at: Date;
}

export const CHAT_RETENTION_DAYS = 244; // ~8 months
export const CHAT_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_CHAT_MIME_TYPES: Record<string, { ext: string; isImage: boolean }> = {
  'image/png': { ext: 'png', isImage: true },
  'image/jpeg': { ext: 'jpg', isImage: true },
  'image/webp': { ext: 'webp', isImage: true },
  'image/gif': { ext: 'gif', isImage: true },
  'application/pdf': { ext: 'pdf', isImage: false },
  'text/plain': { ext: 'txt', isImage: false },
  'application/msword': { ext: 'doc', isImage: false },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: 'docx', isImage: false },
  'application/vnd.ms-excel': { ext: 'xls', isImage: false },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { ext: 'xlsx', isImage: false },
  'application/zip': { ext: 'zip', isImage: false },
};

export function getEightMonthsAgoDate(now = new Date()): Date {
  return new Date(now.getTime() - CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export function getEightMonthsAheadDate(now = new Date()): Date {
  return new Date(now.getTime() + CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}
