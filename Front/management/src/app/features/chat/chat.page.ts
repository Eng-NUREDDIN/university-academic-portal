import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface DirectoryPerson {
  userId: string;
  username: string;
  displayNameAr: string;
  departmentAr: string | null;
  role: string;
  roleLabelAr: string;
}

interface ConversationSummary {
  conversationId: string;
  peer: {
    userId: string;
    displayNameAr: string;
    role: string;
    roleLabelAr: string;
    departmentAr: string | null;
  };
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
}

interface AttachmentMeta {
  attachmentId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
}

interface ChatMessage {
  messageId: string;
  senderUserId: string;
  senderNameAr: string;
  senderRole: string;
  isMine: boolean;
  body: string;
  attachments: AttachmentMeta[];
  createdAt: string;
}

interface ThreadPayload {
  conversationId: string;
  retentionDays: number;
  peer: {
    userId: string;
    displayNameAr: string;
    role: string;
    roleLabelAr: string;
    departmentAr: string | null;
  };
  messages: ChatMessage[];
}

@Component({
  template: `
    <div class="page-head">
      <div>
        <span class="page-kicker">التواصل الداخلي · الكادر التعليمي والموظفون فقط</span>
        <h1>المراسلات الداخلية (تشات الموظفين والمدرّسين)</h1>
        <p>ابحث عن أي اسم من الكادر أو الموظفين وابدأ المحادثة فوراً مع إمكانية إرسال الصور والملفات. لا توجد محادثات بين الطلاب.</p>
      </div>
      <span class="pill ok">يُحتفظ بالسجل لآخر 8 أشهر تلقائياً</span>
    </div>

    @if (feedback()) {
      <div class="banner banner-err">{{ feedback() }}</div>
    }

    <div class="chat-shell">
      <aside class="chat-list panel-glass" aria-label="دليل الكادر والمحادثات">
        <div class="search-box">
          <input
            type="search"
            [value]="search()"
            (input)="onSearch($any($event.target).value)"
            placeholder="ابحث بالاسم أو القسم أو الدور…"
          />
        </div>

        @if (conversations().length > 0 && !search().trim()) {
          <div class="list-label">المحادثات الأخيرة</div>
          @for (c of conversations(); track c.conversationId) {
            <button
              type="button"
              class="person-item"
              [class.active]="activeThread()?.conversationId === c.conversationId"
              (click)="openByConversation(c.conversationId)"
            >
              <strong>{{ c.peer.displayNameAr }}</strong>
              <span class="muted">{{ c.lastMessagePreview || c.peer.roleLabelAr }}</span>
            </button>
          }
        }

        <div class="list-label">دليل جميع الموظفين والهيئة التدريسية ({{ directory().length }})</div>
        @for (p of directory(); track p.userId) {
          <button
            type="button"
            class="person-item"
            [class.active]="activeThread()?.peer?.userId === p.userId"
            (click)="openByPeer(p.userId)"
          >
            <strong>{{ p.displayNameAr }}</strong>
            <span class="muted">{{ p.roleLabelAr }} @if (p.departmentAr) { · {{ p.departmentAr }} }</span>
          </button>
        } @empty {
          <p class="muted" style="padding:8px;">لا توجد أسماء مطابقة.</p>
        }
      </aside>

      <section class="chat-main panel-glass" aria-label="نافذة المحادثة">
        @if (activeThread(); as t) {
          <header class="thread-head">
            <div>
              <strong>{{ t.peer.displayNameAr }}</strong>
              <div class="muted">{{ t.peer.roleLabelAr }} (<span class="code-ltr">{{ t.peer.role }}</span>) @if (t.peer.departmentAr) { · {{ t.peer.departmentAr }} }</div>
            </div>
            <span class="pill neutral">آخر 8 أشهر</span>
          </header>

          <div class="messages-area">
            @for (m of t.messages; track m.messageId) {
              <div class="msg-bubble" [class.mine]="m.isMine">
                <div class="msg-meta">
                  <strong>{{ m.isMine ? 'أنت' : m.senderNameAr }}</strong>
                  <span>{{ formatTime(m.createdAt) }}</span>
                </div>
                @if (m.body) {
                  <p class="msg-body">{{ m.body }}</p>
                }
                @for (att of m.attachments; track att.attachmentId) {
                  <button type="button" class="attach-chip" (click)="downloadAttachment(att)">
                    <span>{{ att.isImage ? 'صورة' : 'ملف' }}: {{ att.fileName }}</span>
                    <small>({{ formatSize(att.sizeBytes) }})</small>
                  </button>
                }
              </div>
            } @empty {
              <div class="empty-chat">لا توجد رسائل خلال آخر 8 أشهر. ابدأ المحادثة الآن.</div>
            }
          </div>

          <form class="composer" (submit)="send($event)">
            @if (pendingFile(); as f) {
              <div class="pending-file">
                <span>مرفق جاهز للإرسال: <strong>{{ f.fileName }}</strong></span>
                <button type="button" class="btn-clear" (click)="pendingFile.set(null)">إزالة</button>
              </div>
            }
            <div class="composer-row">
              <label class="file-btn" title="إرفاق صورة أو ملف (حتى 10 MB)">
                <input type="file" hidden accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.doc,.docx,.xls,.xlsx,.zip" (change)="onFileSelected($event)" />
                <span>إرفاق صورة/ملف</span>
              </label>
              <input
                type="text"
                class="msg-input"
                [value]="draftText()"
                (input)="draftText.set($any($event.target).value)"
                placeholder="اكتب رسالتك هنا…"
              />
              <button type="submit" class="btn-primary" [disabled]="busy() || (!draftText().trim() && !pendingFile())">
                إرسال
              </button>
            </div>
          </form>
        } @else {
          <div class="empty-chat">اختر أي موظف أو عضو هيئة تدريسية من الدليل على اليمين لبدء المحادثة فوراً.</div>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .banner-err { margin-bottom: 12px; padding: 10px 14px; border-radius: 12px; background: rgba(160, 42, 42, 0.12); color: #7f1d1d; font-size: 0.9rem; }
      .panel-glass {
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(20, 51, 38, 0.14);
        border-radius: 16px;
        padding: 14px;
      }
      .chat-shell { display: grid; grid-template-columns: 300px 1fr; gap: 14px; min-height: 540px; }
      @media (max-width: 860px) { .chat-shell { grid-template-columns: 1fr; } }
      .chat-list { display: flex; flex-direction: column; gap: 6px; max-height: 620px; overflow-y: auto; }
      .search-box input { width: 100%; box-sizing: border-box; padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.85); font-family: inherit; }
      .list-label { font-size: 0.78rem; font-weight: 700; color: #143326; opacity: 0.75; margin: 10px 4px 4px; }
      .person-item {
        display: grid; text-align: start; gap: 2px; padding: 9px 11px; border-radius: 11px;
        border: 1px solid transparent; background: rgba(255,255,255,0.4); cursor: pointer; font-family: inherit; color: #111513;
      }
      .person-item:hover { background: rgba(20,51,38,0.08); }
      .person-item.active { background: rgba(20,51,38,0.14); border-color: rgba(20,51,38,0.28); }
      .muted { opacity: 0.72; font-size: 0.8rem; }
      .chat-main { display: flex; flex-direction: column; justify-content: space-between; min-height: 540px; }
      .thread-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid rgba(20,51,38,0.12); }
      .messages-area { flex: 1; display: flex; flex-direction: column; gap: 10px; padding: 14px 4px; overflow-y: auto; max-height: 410px; }
      .msg-bubble { max-width: 78%; align-self: flex-start; padding: 10px 13px; border-radius: 14px; background: rgba(255,255,255,0.8); border: 1px solid rgba(20,51,38,0.12); }
      .msg-bubble.mine { align-self: flex-end; background: rgba(20,51,38,0.14); border-color: rgba(20,51,38,0.24); }
      .msg-meta { display: flex; gap: 10px; justify-content: space-between; font-size: 0.74rem; opacity: 0.75; margin-bottom: 4px; }
      .msg-body { margin: 0; font-size: 0.92rem; white-space: pre-wrap; }
      .attach-chip { margin-top: 6px; display: inline-flex; gap: 6px; align-items: center; padding: 5px 10px; border-radius: 8px; border: 1px solid rgba(20,51,38,0.25); background: rgba(255,255,255,0.9); color: #143326; font-family: inherit; font-size: 0.8rem; cursor: pointer; }
      .empty-chat { margin: auto; text-align: center; opacity: 0.68; font-size: 0.92rem; padding: 24px; }
      .composer { border-top: 1px solid rgba(20,51,38,0.12); padding-top: 10px; display: grid; gap: 8px; }
      .pending-file { display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; border-radius: 9px; background: rgba(20,51,38,0.08); font-size: 0.82rem; }
      .btn-clear { background: transparent; border: none; color: #7f1d1d; font-weight: 600; cursor: pointer; font-family: inherit; }
      .composer-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
      .msg-input { flex: 1; min-width: 180px; padding: 9px 12px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.22); background: rgba(255,255,255,0.86); font-family: inherit; }
      .file-btn { padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(20,51,38,0.26); background: rgba(255,255,255,0.75); color: #143326; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
      .btn-primary { font-family: inherit; background: #143326; color: #f2ece1; border: none; border-radius: 10px; padding: 9px 16px; font-weight: 600; cursor: pointer; }
      button:disabled { opacity: 0.45; cursor: not-allowed; }
    `,
  ],
})
export class FeaturePage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly search = signal('');
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly directory = signal<DirectoryPerson[]>([]);
  readonly conversations = signal<ConversationSummary[]>([]);
  readonly activeThread = signal<ThreadPayload | null>(null);
  readonly draftText = signal('');
  readonly pendingFile = signal<{ fileName: string; mimeType: string; dataBase64: string } | null>(null);

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadDirectory(''), this.loadConversations()]);
  }

  async onSearch(q: string): Promise<void> {
    this.search.set(q);
    await this.loadDirectory(q);
  }

  async loadDirectory(q: string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ directory: DirectoryPerson[] }>(`${environment.apiBaseUrl}/chat/directory`, {
          params: q.trim() ? { q: q.trim() } : {},
        }),
      );
      this.directory.set(res.directory);
    } catch (err) {
      this.showErr(err);
    }
  }

  async loadConversations(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ conversations: ConversationSummary[] }>(`${environment.apiBaseUrl}/chat/conversations`),
      );
      this.conversations.set(res.conversations);
    } catch {
      // ignore initial empty load
    }
  }

  async openByPeer(peerUserId: string): Promise<void> {
    this.feedback.set('');
    try {
      const thread = await firstValueFrom(
        this.http.post<ThreadPayload>(`${environment.apiBaseUrl}/chat/conversations`, { peerUserId }),
      );
      this.activeThread.set(thread);
      await this.loadConversations();
    } catch (err) {
      this.showErr(err);
    }
  }

  async openByConversation(conversationId: string): Promise<void> {
    this.feedback.set('');
    try {
      const thread = await firstValueFrom(
        this.http.get<ThreadPayload>(`${environment.apiBaseUrl}/chat/conversations/${conversationId}/messages`),
      );
      this.activeThread.set(thread);
    } catch (err) {
      this.showErr(err);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      this.feedback.set('الحد الأقصى لحجم الملف هو 10 ميغابايت.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.pendingFile.set({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64: String(reader.result ?? ''),
      });
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  async send(event: Event): Promise<void> {
    event.preventDefault();
    const thread = this.activeThread();
    if (!thread) return;
    this.busy.set(true);
    this.feedback.set('');
    try {
      const payload: Record<string, unknown> = { body: this.draftText() };
      if (this.pendingFile()) payload['attachment'] = this.pendingFile();
      const updated = await firstValueFrom(
        this.http.post<ThreadPayload>(`${environment.apiBaseUrl}/chat/conversations/${thread.conversationId}/messages`, payload),
      );
      this.activeThread.set(updated);
      this.draftText.set('');
      this.pendingFile.set(null);
      await this.loadConversations();
    } catch (err) {
      this.showErr(err);
    } finally {
      this.busy.set(false);
    }
  }

  async downloadAttachment(att: AttachmentMeta): Promise<void> {
    try {
      const blob = await firstValueFrom(
        this.http.get(`${environment.apiBaseUrl}/chat/attachments/${att.attachmentId}`, { responseType: 'blob' }),
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      this.showErr(err);
    }
  }

  formatTime(iso: string): string {
    try {
      return new Date(iso).toLocaleString('ar-SY', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return iso;
    }
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private showErr(err: unknown): void {
    this.feedback.set(err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : 'تعذّر إتمام العملية.');
  }
}
