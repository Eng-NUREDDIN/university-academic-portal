import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicUser } from '../../auth/domain/auth.types.js';
import type { WorkgroupDoc } from '../domain/workgroups.types.js';
import { WorkgroupsRepository } from '../infrastructure/workgroups.repository.js';

@Injectable()
export class WorkgroupsService {
  constructor(private readonly repo: WorkgroupsRepository) {}

  private canManageGroup(user: PublicUser, group: WorkgroupDoc): boolean {
    if (['ACT-05', 'ACT-07', 'ACT-08'].includes(user.role)) return true;
    return Boolean(group.coordinator_user_id && group.coordinator_user_id === user.userId);
  }

  private assertCanCreate(user: PublicUser): void {
    if (!['ACT-05', 'ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('إنشاء مجموعات العمل محصور بالمدرّس (ACT-05) أو المعتمد (ACT-07) أو مسؤول النظام (ACT-08).');
    }
  }

  async list(user: PublicUser, sectionId?: string) {
    const [groups, requests] = await Promise.all([
      this.repo.listGroups(sectionId),
      this.repo.listJoinRequests(),
    ]);

    return {
      groups: groups.map((g) => ({
        workgroupId: g.workgroup_id,
        sectionId: g.section_id,
        courseCode: g.course_code,
        titleAr: g.title_ar,
        maxMembers: g.max_members,
        memberCount: g.members.length,
        coordinatorUserId: g.coordinator_user_id,
        canManage: this.canManageGroup(user, g),
        isMember: g.members.some((m) => m.user_id === user.userId),
        members: g.members.map((m) => ({
          userId: m.user_id,
          displayNameAr: m.display_name_ar,
          addedByRole: m.added_by_role,
          joinedAt: m.joined_at,
        })),
        joinRequests: requests
          .filter((r) => r.workgroup_id === g.workgroup_id && (this.canManageGroup(user, g) || r.student_user_id === user.userId))
          .map((r) => ({
            joinRequestId: r.join_request_id,
            workgroupId: r.workgroup_id,
            studentUserId: r.student_user_id,
            studentNameAr: r.student_name_ar,
            status: r.status,
            noteAr: r.note_ar,
            createdAt: r.created_at,
          })),
      })),
    };
  }

  async createGroup(
    user: PublicUser,
    body: { sectionId?: unknown; courseCode?: unknown; titleAr?: unknown; maxMembers?: unknown; coordinatorUserId?: unknown },
  ) {
    this.assertCanCreate(user);
    const sectionId = typeof body.sectionId === 'string' ? body.sectionId.trim() : '';
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim() : '';
    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    const maxMembers = Number(body.maxMembers ?? 5);
    const coordinatorUserId =
      typeof body.coordinatorUserId === 'string' && body.coordinatorUserId.trim()
        ? body.coordinatorUserId.trim()
        : null;

    if (!sectionId || !courseCode || !titleAr || !Number.isInteger(maxMembers) || maxMembers < 1 || maxMembers > 20) {
      throw new BadRequestException('بيانات مجموعة العمل غير مكتملة أو السعة غير صالحة (1–20).');
    }

    const now = new Date();
    const workgroupId = `wg-${randomUUID().slice(0, 8)}`;
    await this.repo.insertGroup({
      workgroup_id: workgroupId,
      section_id: sectionId,
      course_code: courseCode,
      title_ar: titleAr,
      max_members: maxMembers,
      coordinator_user_id: coordinatorUserId,
      created_by_user_id: user.userId,
      members: [],
      created_at: now,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'WORKGROUP_CREATED',
      entity_type: 'workgroups',
      entity_id: workgroupId,
      outcome: 'ALLOWED',
      summary_ar: `إنشاء مجموعة عمل (${titleAr}) للشعبة ${sectionId}.`,
      created_at: now,
    });

    return this.list(user);
  }

  async assignMember(user: PublicUser, workgroupId: string, body: { userId?: unknown }) {
    const group = await this.repo.findGroup(workgroupId);
    if (!group) throw new NotFoundException('مجموعة العمل غير موجودة.');
    if (!this.canManageGroup(user, group)) {
      await this.repo.appendAudit({
        audit_id: `aud-${randomUUID().slice(0, 8)}`,
        actor_user_id: user.userId,
        actor_role: user.role,
        action: 'WORKGROUP_ASSIGN_DENIED',
        entity_type: 'workgroups',
        entity_id: workgroupId,
        outcome: 'DENIED',
        summary_ar: 'محاولة إسناد عضو دون صلاحية إدارة المجموعة.',
        created_at: new Date(),
      });
      throw new ForbiddenException('لا تملك صلاحية إدارة أعضاء هذه المجموعة.');
    }

    const targetUserId = typeof body.userId === 'string' ? body.userId.trim() : '';
    if (!targetUserId) throw new BadRequestException('معرّف الطالب مطلوب.');
    const targetUser = await this.repo.findUserById(targetUserId);
    if (!targetUser) throw new NotFoundException('الحساب المطلوب غير موجود.');

    const added = await this.repo.addMember(workgroupId, {
      user_id: targetUser.user_id,
      display_name_ar: targetUser.display_name_ar,
      added_by_user_id: user.userId,
      added_by_role: user.role,
      joined_at: new Date(),
    });
    if (!added) {
      throw new ConflictException('الطالب عضو مسبقاً في المجموعة أو أن المجموعة مكتملة السعة.');
    }

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'WORKGROUP_MEMBER_ASSIGNED',
      entity_type: 'workgroups',
      entity_id: workgroupId,
      outcome: 'ALLOWED',
      summary_ar: `إسناد ${targetUser.display_name_ar} إلى مجموعة ${group.title_ar}.`,
      created_at: new Date(),
    });

    return this.list(user);
  }

  async requestJoin(user: PublicUser, workgroupId: string, body: { noteAr?: unknown }) {
    if (user.role !== 'ACT-03') {
      throw new ForbiddenException('تقديم طلب الانضمام متاح للطالب الحالي (ACT-03) فقط.');
    }
    const group = await this.repo.findGroup(workgroupId);
    if (!group) throw new NotFoundException('مجموعة العمل غير موجودة.');
    if (group.members.some((m) => m.user_id === user.userId)) {
      throw new ConflictException('أنت عضو فعلي في هذه المجموعة.');
    }
    if (group.members.length >= group.max_members) {
      throw new ConflictException('اكتملت سعة المجموعة.');
    }
    const existing = await this.repo.findPendingJoinRequest(workgroupId, user.userId);
    if (existing) {
      throw new ConflictException('لديك طلب انضمام قيد الانتظار لهذه المجموعة بالفعل.');
    }

    const noteAr = typeof body.noteAr === 'string' && body.noteAr.trim() ? body.noteAr.trim() : null;
    await this.repo.insertJoinRequest({
      join_request_id: `wgj-${randomUUID().slice(0, 8)}`,
      workgroup_id: workgroupId,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      status: 'PENDING',
      note_ar: noteAr,
      decided_by_user_id: null,
      decided_at: null,
      created_at: new Date(),
    });

    return this.list(user);
  }

  async decideJoinRequest(
    user: PublicUser,
    joinRequestId: string,
    body: { decision?: unknown; noteAr?: unknown },
  ) {
    const req = await this.repo.findJoinRequest(joinRequestId);
    if (!req) throw new NotFoundException('طلب الانضمام غير موجود.');
    const group = await this.repo.findGroup(req.workgroup_id);
    if (!group) throw new NotFoundException('مجموعة العمل غير موجودة.');
    if (!this.canManageGroup(user, group)) {
      throw new ForbiddenException('لا تملك صلاحية البتّ في طلبات انضمام هذه المجموعة.');
    }
    if (req.status !== 'PENDING') {
      throw new ConflictException('تم البتّ في هذا الطلب مسبقاً.');
    }

    const decision = body.decision === 'APPROVED' || body.decision === 'REJECTED' ? body.decision : null;
    if (!decision) {
      throw new BadRequestException('القرار يجب أن يكون APPROVED أو REJECTED.');
    }

    if (decision === 'APPROVED') {
      const added = await this.repo.addMember(group.workgroup_id, {
        user_id: req.student_user_id,
        display_name_ar: req.student_name_ar,
        added_by_user_id: user.userId,
        added_by_role: user.role,
        joined_at: new Date(),
      });
      if (!added) {
        throw new ConflictException('تعذّر القبول لأن المجموعة مكتملة السعة أو الطالب مضاف مسبقاً.');
      }
    }

    const noteAr = typeof body.noteAr === 'string' && body.noteAr.trim() ? body.noteAr.trim() : null;
    await this.repo.updateJoinRequest(joinRequestId, {
      status: decision,
      decided_by_user_id: user.userId,
      decided_at: new Date(),
      note_ar: noteAr,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: decision === 'APPROVED' ? 'WORKGROUP_JOIN_APPROVED' : 'WORKGROUP_JOIN_REJECTED',
      entity_type: 'workgroup_join_requests',
      entity_id: joinRequestId,
      outcome: 'ALLOWED',
      summary_ar: `${decision === 'APPROVED' ? 'قبول' : 'رفض'} انضمام ${req.student_name_ar} إلى ${group.title_ar}.`,
      created_at: new Date(),
    });

    return this.list(user);
  }
}
