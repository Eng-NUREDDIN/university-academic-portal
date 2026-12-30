import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { MongoService } from '../../../platform/database/mongo.service.js';
import {
  isRoleAllowedForPortal,
  resolveEffectivePermissions,
  ROLE_LABELS_AR,
  type PortalType,
  type PublicUser,
  type UserAccountDoc,
} from '../domain/auth.types.js';
import { AuthRepository } from '../infrastructure/auth.repository.js';
import {
  generateSessionToken,
  hashSessionToken,
  verifyPassword,
} from '../infrastructure/password.js';

const SESSION_TTL_HOURS = 12;

export interface LoginInput {
  username?: unknown;
  password?: unknown;
  portal?: unknown;
}

export interface LoginResult {
  token: string;
  expiresAt: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly mongo: MongoService,
  ) {}

  private toPublicUser(user: UserAccountDoc, portal: PortalType): PublicUser {
    return {
      userId: user.user_id,
      username: user.username,
      email: user.email,
      displayNameAr: user.display_name_ar,
      departmentAr: user.department_ar ?? null,
      role: user.primary_actor_role,
      roleLabelAr: ROLE_LABELS_AR[user.primary_actor_role],
      permissions: resolveEffectivePermissions(user),
      portal,
      isSyntheticDemo: user.is_synthetic_demo,
    };
  }

  private ensureDbConfigured(): void {
    if (!this.mongo.isConfigured()) {
      throw new ServiceUnavailableException('قاعدة البيانات غير مهيأة حالياً.');
    }
  }

  async login(input: LoginInput): Promise<LoginResult> {
    this.ensureDbConfigured();
    const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const portal = input.portal === 'student' || input.portal === 'management' ? input.portal : null;

    if (!username || !password || !portal) {
      throw new BadRequestException('يرجى إدخال اسم المستخدم وكلمة المرور وتحديد البوابة.');
    }

    const user = await this.repo.findUserByUsername(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة.');
    }
    if (user.account_status !== 'ACTIVE') {
      throw new ForbiddenException('هذا الحساب موقوف حالياً.');
    }
    if (!isRoleAllowedForPortal(user.primary_actor_role, portal)) {
      throw new ForbiddenException(
        portal === 'student'
          ? 'هذا الحساب غير مخوّل للدخول إلى بوابة الطالب.'
          : 'هذا الحساب غير مخوّل للدخول إلى النظام الإداري.',
      );
    }

    const token = generateSessionToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 60 * 60 * 1000);

    await this.repo.createSession({
      session_id: randomUUID(),
      user_id: user.user_id,
      portal,
      token_hash: hashSessionToken(token),
      issued_session_version: user.session_version,
      created_at: now,
      expires_at: expiresAt,
      revoked_at: null,
    });

    return {
      token,
      expiresAt: expiresAt.toISOString(),
      user: this.toPublicUser(user, portal),
    };
  }

  async getCurrentUser(token: string | null): Promise<PublicUser> {
    this.ensureDbConfigured();
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }
    const session = await this.repo.findActiveSessionByTokenHash(hashSessionToken(token));
    if (!session) {
      throw new UnauthorizedException('انتهت الجلسة أو تم تسجيل الخروج.');
    }
    const user = await this.repo.findUserById(session.user_id);
    if (!user || user.account_status !== 'ACTIVE' || user.session_version !== session.issued_session_version) {
      throw new UnauthorizedException('تم إبطال الجلسة بسبب تحديث حالة الحساب أو صلاحياته.');
    }
    return this.toPublicUser(user, session.portal);
  }

  async logout(token: string | null): Promise<{ status: 'ok' }> {
    this.ensureDbConfigured();
    if (token) {
      await this.repo.revokeSessionByTokenHash(hashSessionToken(token));
    }
    return { status: 'ok' };
  }
}
