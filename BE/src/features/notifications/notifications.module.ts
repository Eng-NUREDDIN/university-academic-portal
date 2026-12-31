import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { extractBearerToken } from '../../platform/http/bearer.js';
import { MongoService } from '../../platform/database/mongo.service.js';
import { AuthService } from '../auth/application/auth.service.js';
import { AuthModule } from '../auth/auth.module.js';
import type { PublicUser } from '../auth/domain/auth.types.js';

export interface NotificationDoc {
  notification_id: string;
  user_id: string;
  title_ar: string;
  body_ar: string;
  category: 'ACADEMIC' | 'DOCUMENTS' | 'LAB' | 'ATTENDANCE' | 'SYSTEM';
  is_read: boolean;
  created_at: Date;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly mongo: MongoService,
  ) {}

  async pushToUser(userId: string, titleAr: string, bodyAr: string, category: NotificationDoc['category'] = 'SYSTEM') {
    const db = await this.mongo.getDb();
    const doc: NotificationDoc = {
      notification_id: `ntf-${randomUUID().slice(0, 8)}`,
      user_id: userId,
      title_ar: titleAr,
      body_ar: bodyAr,
      category,
      is_read: false,
      created_at: new Date(),
    };
    await db.collection<NotificationDoc>('notifications').insertOne(doc);
    return doc;
  }

  async getMy(user: PublicUser) {
    const db = await this.mongo.getDb();
    const items = await db
      .collection<NotificationDoc>('notifications')
      .find({ user_id: user.userId })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();
    return {
      unreadCount: items.filter((n) => !n.is_read).length,
      notifications: items.map((n) => ({
        notificationId: n.notification_id,
        titleAr: n.title_ar,
        bodyAr: n.body_ar,
        category: n.category,
        isRead: n.is_read,
        createdAt: n.created_at,
      })),
    };
  }

  async markRead(user: PublicUser, notificationId: string) {
    const db = await this.mongo.getDb();
    const res = await db
      .collection<NotificationDoc>('notifications')
      .updateOne({ notification_id: notificationId, user_id: user.userId }, { $set: { is_read: true } });
    if (res.matchedCount === 0) throw new NotFoundException('الإشعار غير موجود.');
    return this.getMy(user);
  }

  async markAllRead(user: PublicUser) {
    const db = await this.mongo.getDb();
    await db.collection<NotificationDoc>('notifications').updateMany({ user_id: user.userId, is_read: false }, { $set: { is_read: true } });
    return this.getMy(user);
  }

  async broadcast(
    actor: PublicUser,
    body: { targetUserId?: unknown; targetRole?: unknown; titleAr?: unknown; bodyAr?: unknown; category?: unknown },
  ) {
    if (!['ACT-05', 'ACT-06', 'ACT-07', 'ACT-08'].includes(actor.role)) {
      throw new ForbiddenException('إرسال الإشعارات الجماعية محصور بكادر الكلية والإدارة.');
    }
    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    const bodyAr = typeof body.bodyAr === 'string' ? body.bodyAr.trim() : '';
    if (titleAr.length < 2 || bodyAr.length < 3) {
      throw new BadRequestException('عنوان الإشعار ونصّه مطلوبان.');
    }
    const catRaw = String(body.category ?? 'SYSTEM');
    const category: NotificationDoc['category'] = ['ACADEMIC', 'DOCUMENTS', 'LAB', 'ATTENDANCE', 'SYSTEM'].includes(catRaw)
      ? (catRaw as NotificationDoc['category'])
      : 'SYSTEM';

    const db = await this.mongo.getDb();
    let targetIds: string[] = [];
    if (typeof body.targetUserId === 'string' && body.targetUserId.trim()) {
      targetIds = [body.targetUserId.trim()];
    } else if (typeof body.targetRole === 'string' && body.targetRole.trim()) {
      const users = await db
        .collection<{ user_id: string }>('user_accounts')
        .find({ primary_actor_role: body.targetRole.trim(), account_status: 'ACTIVE' })
        .toArray();
      targetIds = users.map((u) => u.user_id);
    } else {
      throw new BadRequestException('حدد مستخدماً أو دوراً مستهدفاً.');
    }

    const now = new Date();
    if (targetIds.length > 0) {
      await db.collection<NotificationDoc>('notifications').insertMany(
        targetIds.map((uid) => ({
          notification_id: `ntf-${randomUUID().slice(0, 8)}`,
          user_id: uid,
          title_ar: titleAr,
          body_ar: bodyAr,
          category,
          is_read: false,
          created_at: now,
        })),
      );
    }
    return { sentCount: targetIds.length };
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly auth: AuthService,
    private readonly service: NotificationsService,
  ) {}

  @Get('my')
  async my(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.getMy(user);
  }

  @Post(':notificationId/read')
  @HttpCode(200)
  async read(
    @Headers('authorization') authorization: string | undefined,
    @Param('notificationId') notificationId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.markRead(user, notificationId);
  }

  @Post('read-all')
  @HttpCode(200)
  async readAll(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.markAllRead(user);
  }

  @Post('broadcast')
  @HttpCode(201)
  async broadcast(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { targetUserId?: unknown; targetRole?: unknown; titleAr?: unknown; bodyAr?: unknown; category?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.service.broadcast(user, body ?? {});
  }
}

@Module({
  imports: [AuthModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
