import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicUser } from '../../auth/domain/auth.types.js';
import {
  computeGroupStatus,
  type LabGroupConfigDoc,
  type LabGroupDoc,
  type LabGroupMemberDoc,
  type ProjectProposalStatus,
} from '../domain/lab-groups.types.js';
import { LabGroupsRepository } from '../infrastructure/lab-groups.repository.js';

@Injectable()
export class LabGroupsService {
  constructor(private readonly repo: LabGroupsRepository) {}

  private isInstructor(user: PublicUser): boolean {
    return ['ACT-05', 'ACT-07', 'ACT-08'].includes(user.role);
  }

  private assertInstructor(user: PublicUser): void {
    if (!this.isInstructor(user)) {
      throw new ForbiddenException('هذه العملية محصورة بمسؤول مادة العملي (ACT-05 / ACT-07 / ACT-08).');
    }
  }

  private assertStudent(user: PublicUser): void {
    if (user.role !== 'ACT-03') {
      throw new ForbiddenException('هذه العملية متاحة للطالب الحالي (ACT-03) فقط.');
    }
  }

  private isDeadlinePassed(config: LabGroupConfigDoc): boolean {
    return Date.now() > new Date(config.join_deadline).getTime();
  }

  private async getConfigOrThrow(courseCode: string): Promise<LabGroupConfigDoc> {
    const cfg = await this.repo.findConfig(courseCode);
    if (!cfg || !cfg.has_lab) {
      throw new NotFoundException('هذه المادة لا تحتوي على قسم عملي مفعّل.');
    }
    return cfg;
  }

  async listCourses(user: PublicUser) {
    const onlyPublished = !this.isInstructor(user);
    const configs = await this.repo.listConfigs(onlyPublished);
    return {
      courses: configs.map((c) => ({
        courseCode: c.course_code,
        courseTitleAr: c.course_title_ar,
        minSize: c.min_size,
        maxSize: c.max_size,
        instructionsAr: c.instructions_ar,
        joinDeadline: c.join_deadline,
        deadlinePassed: this.isDeadlinePassed(c),
        published: c.published,
      })),
    };
  }

  async getCourseWorkspace(user: PublicUser, courseCode: string) {
    const config = await this.getConfigOrThrow(courseCode);
    const instructor = this.isInstructor(user);
    if (!instructor && !config.published) {
      throw new ForbiddenException('لم تُنشر تعليمات العملي لهذه المادة بعد.');
    }

    const [groups, allMembers, students, transfers] = await Promise.all([
      this.repo.listGroups(courseCode),
      this.repo.listMembersByCourse(courseCode),
      this.repo.listStudents(),
      this.repo.listTransfers(courseCode),
    ]);

    const joinedSet = new Set(
      allMembers.filter((m) => m.status === 'JOINED' || m.status === 'LOCKED').map((m) => m.student_user_id),
    );

    // Duplicate project title detection (soft warning for instructor)
    const titleCounts = new Map<string, number>();
    for (const g of groups) {
      const t = (g.project_title_ar ?? '').trim().toLowerCase();
      if (t) titleCounts.set(t, (titleCounts.get(t) ?? 0) + 1);
    }

    const groupViews = groups.map((g) => {
      const members = allMembers.filter((m) => m.group_id === g.group_id);
      const joinedCount = members.filter((m) => m.status === 'JOINED' || m.status === 'LOCKED').length;
      const computedStatus = computeGroupStatus(g, joinedCount, config);
      const normTitle = (g.project_title_ar ?? '').trim().toLowerCase();
      const duplicateProjectTitle = Boolean(normTitle && (titleCounts.get(normTitle) ?? 0) > 1);
      const myMembership = members.find(
        (m) => m.student_user_id === user.userId && ['JOINED', 'LOCKED', 'INVITED', 'PENDING_JOIN'].includes(m.status),
      );
      const isMember = myMembership?.status === 'JOINED' || myMembership?.status === 'LOCKED';
      const isLeader = g.leader_user_id === user.userId;

      return {
        groupId: g.group_id,
        courseCode: g.course_code,
        titleAr: g.title_ar,
        leaderUserId: g.leader_user_id,
        isOverride: g.is_override,
        status: computedStatus,
        joinedCount,
        projectTitleAr: g.project_title_ar,
        projectDescriptionAr: g.project_description_ar,
        projectStatus: g.project_status,
        projectFeedbackAr: g.project_feedback_ar,
        projectUpdatedAt: g.project_updated_at,
        duplicateProjectTitle,
        canEditProject:
          instructor || (isMember && g.project_status !== 'ACCEPTED'),
        isMember,
        isLeader,
        myMembershipId: myMembership?.membership_id ?? null,
        myMembershipStatus: myMembership?.status ?? null,
        members: members
          .filter((m) =>
            instructor ||
            m.status === 'JOINED' ||
            m.status === 'LOCKED' ||
            m.student_user_id === user.userId ||
            (isLeader && ['INVITED', 'PENDING_JOIN'].includes(m.status)),
          )
          .map((m) => ({
            membershipId: m.membership_id,
            studentUserId: m.student_user_id,
            studentNameAr: m.student_name_ar,
            status: m.status,
            noteAr: m.note_ar,
          })),
      };
    });

    const myInvites = instructor
      ? []
      : allMembers
          .filter((m) => m.student_user_id === user.userId && ['INVITED', 'PENDING_JOIN'].includes(m.status))
          .map((m) => ({
            membershipId: m.membership_id,
            groupId: m.group_id,
            groupTitleAr: groups.find((g) => g.group_id === m.group_id)?.title_ar ?? m.group_id,
            status: m.status,
          }));

    return {
      config: {
        courseCode: config.course_code,
        courseTitleAr: config.course_title_ar,
        minSize: config.min_size,
        maxSize: config.max_size,
        instructionsAr: config.instructions_ar,
        joinDeadline: config.join_deadline,
        deadlinePassed: this.isDeadlinePassed(config),
        published: config.published,
      },
      groups: groupViews,
      myInvites,
      studentsDirectory: students
        .filter((s) => instructor || s.user_id !== user.userId)
        .map((s) => ({
          userId: s.user_id,
          username: s.username,
          displayNameAr: s.display_name_ar,
          hasJoinedGroup: joinedSet.has(s.user_id),
        })),
      unassignedStudents: instructor
        ? students
            .filter((s) => !joinedSet.has(s.user_id))
            .map((s) => ({ userId: s.user_id, username: s.username, displayNameAr: s.display_name_ar }))
        : [],
      underMinimumGroups: instructor
        ? groupViews.filter((g) => g.status === 'UNDER_MINIMUM' || (!g.isOverride && g.joinedCount < config.min_size))
        : [],
      transfers: transfers
        .filter((t) => instructor || t.student_user_id === user.userId)
        .map((t) => ({
          transferId: t.transfer_id,
          studentUserId: t.student_user_id,
          studentNameAr: t.student_name_ar,
          fromGroupId: t.from_group_id,
          toGroupId: t.to_group_id,
          reasonAr: t.reason_ar,
          status: t.status,
          decisionNoteAr: t.decision_note_ar,
          createdAt: t.created_at,
        })),
    };
  }

  async saveConfig(
    user: PublicUser,
    courseCode: string,
    body: {
      courseTitleAr?: unknown;
      minSize?: unknown;
      maxSize?: unknown;
      instructionsAr?: unknown;
      joinDeadline?: unknown;
      published?: unknown;
    },
  ) {
    this.assertInstructor(user);
    const minSize = Number(body.minSize);
    const maxSize = Number(body.maxSize);
    const instructionsAr = typeof body.instructionsAr === 'string' ? body.instructionsAr.trim() : '';
    const deadline = new Date(String(body.joinDeadline ?? ''));
    if (!Number.isInteger(minSize) || !Number.isInteger(maxSize) || minSize < 1 || maxSize < minSize) {
      throw new BadRequestException('القيم minSize و maxSize غير صالحة (يجب أن يكون maxSize >= minSize >= 1).');
    }
    if (Number.isNaN(deadline.getTime())) {
      throw new BadRequestException('تاريخ انتهاء المهلة غير صالح.');
    }

    const existing = await this.repo.findConfig(courseCode);
    await this.repo.upsertConfig({
      course_code: courseCode,
      course_title_ar:
        typeof body.courseTitleAr === 'string' && body.courseTitleAr.trim()
          ? body.courseTitleAr.trim()
          : existing?.course_title_ar ?? courseCode,
      has_lab: true,
      min_size: minSize,
      max_size: maxSize,
      instructions_ar: instructionsAr,
      join_deadline: deadline,
      published: typeof body.published === 'boolean' ? body.published : true,
      updated_by_user_id: user.userId,
      updated_at: new Date(),
    });

    return this.getCourseWorkspace(user, courseCode);
  }

  async createGroup(
    user: PublicUser,
    courseCode: string,
    body: {
      titleAr?: unknown;
      projectTitleAr?: unknown;
      projectDescriptionAr?: unknown;
      isOverride?: unknown;
      memberUserIds?: unknown;
    },
  ) {
    const config = await this.getConfigOrThrow(courseCode);
    const instructor = this.isInstructor(user);
    const isOverride = instructor && Boolean(body.isOverride);

    if (!instructor) {
      this.assertStudent(user);
      if (!config.published) throw new ForbiddenException('لم تُنشر تعليمات العملي بعد.');
      if (this.isDeadlinePassed(config)) {
        throw new ForbiddenException('انتهت مهلة إنشاء وتعديل الغروبات. يمكنك إرسال طلب نقل استثنائي للمدرّس.');
      }
    }

    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    if (titleAr.length < 2) throw new BadRequestException('اسم المجموعة مطلوب.');

    const projectTitleAr =
      typeof body.projectTitleAr === 'string' && body.projectTitleAr.trim() ? body.projectTitleAr.trim() : null;
    const projectDescriptionAr =
      typeof body.projectDescriptionAr === 'string' && body.projectDescriptionAr.trim()
        ? body.projectDescriptionAr.trim()
        : null;

    const now = new Date();
    const groupId = `lgrp-${randomUUID().slice(0, 8)}`;

    await this.repo.withTransaction(async (session) => {
      if (!instructor) {
        const existingJoined = await this.repo.findActiveJoined(courseCode, user.userId, session);
        if (existingJoined) {
          throw new ConflictException('أنت عضو فعلاً في مجموعة أخرى ضمن هذه المادة.');
        }
      }

      const group: LabGroupDoc = {
        group_id: groupId,
        course_code: courseCode,
        title_ar: titleAr,
        leader_user_id: instructor ? null : user.userId,
        is_override: isOverride,
        locked_by_instructor: false,
        project_title_ar: projectTitleAr,
        project_description_ar: projectDescriptionAr,
        project_status: 'NOT_SUBMITTED',
        project_feedback_ar: null,
        project_reviewed_by: null,
        project_updated_at: projectTitleAr || projectDescriptionAr ? now : null,
        created_by_user_id: user.userId,
        created_at: now,
        updated_at: now,
      };
      await this.repo.insertGroup(group, session);

      if (!instructor) {
        const mId = `lm-${randomUUID().slice(0, 8)}`;
        await this.repo.insertMember(
          {
            membership_id: mId,
            group_id: groupId,
            course_code: courseCode,
            student_user_id: user.userId,
            student_name_ar: user.displayNameAr,
            status: 'JOINED',
            invited_by_user_id: user.userId,
            note_ar: 'مؤسس المجموعة',
            created_at: now,
            updated_at: now,
          },
          session,
        );
        await this.repo.autoCancelOtherPending(courseCode, user.userId, mId, session);
      } else if (Array.isArray(body.memberUserIds)) {
        // Instructor manual override: add any number of students (1 person or > max_size)
        for (const uid of body.memberUserIds) {
          if (typeof uid !== 'string' || !uid.trim()) continue;
          const stu = await this.repo.findStudentById(uid.trim());
          if (!stu) continue;
          const prev = await this.repo.findActiveJoined(courseCode, stu.user_id, session);
          if (prev) {
            await this.repo.updateMember(prev.membership_id, { status: 'REMOVED_BY_INSTRUCTOR', updated_at: now }, session);
          }
          const mId = `lm-${randomUUID().slice(0, 8)}`;
          await this.repo.insertMember(
            {
              membership_id: mId,
              group_id: groupId,
              course_code: courseCode,
              student_user_id: stu.user_id,
              student_name_ar: stu.display_name_ar,
              status: 'JOINED',
              invited_by_user_id: user.userId,
              note_ar: isOverride ? 'إضافة يدوية استثنائية من المدرّس' : 'إضافة من المدرّس',
              created_at: now,
              updated_at: now,
            },
            session,
          );
          await this.repo.autoCancelOtherPending(courseCode, stu.user_id, mId, session);
        }
      }

      await this.repo.appendAudit(
        {
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: isOverride ? 'LAB_GROUP_OVERRIDE_CREATED' : 'LAB_GROUP_CREATED',
          entity_type: 'lab_groups',
          entity_id: groupId,
          outcome: 'ALLOWED',
          summary_ar: `إنشاء غروب عملي (${titleAr}) في ${courseCode}.`,
          created_at: now,
        },
        session,
      );
    });

    return { groupId, ...(await this.getCourseWorkspace(user, courseCode)) };
  }

  async inviteStudent(user: PublicUser, groupId: string, body: { studentUserId?: unknown }) {
    const group = await this.repo.findGroup(groupId);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');
    const config = await this.getConfigOrThrow(group.course_code);
    const instructor = this.isInstructor(user);

    if (!instructor) {
      this.assertStudent(user);
      if (this.isDeadlinePassed(config)) {
        throw new ForbiddenException('انتهت مهلة إرسال الدعوات.');
      }
      const myJoined = await this.repo.findActiveJoined(group.course_code, user.userId);
      if (!myJoined || myJoined.group_id !== groupId) {
        throw new ForbiddenException('يمكن فقط لأعضاء المجموعة إرسال دعوات للانضمام إليها.');
      }
    }

    const studentUserId = typeof body.studentUserId === 'string' ? body.studentUserId.trim() : '';
    const stu = await this.repo.findStudentById(studentUserId);
    if (!stu) throw new NotFoundException('حساب الطالب غير موجود.');

    const existing = await this.repo.findPendingForGroupAndStudent(groupId, studentUserId);
    if (existing) throw new ConflictException('الطالب مدعو مسبقاً أو عضو في هذه المجموعة.');

    const now = new Date();
    const membershipId = `lm-${randomUUID().slice(0, 8)}`;
    await this.repo.insertMember({
      membership_id: membershipId,
      group_id: groupId,
      course_code: group.course_code,
      student_user_id: stu.user_id,
      student_name_ar: stu.display_name_ar,
      status: 'INVITED',
      invited_by_user_id: user.userId,
      note_ar: 'دعوة للانضمام إلى المجموعة',
      created_at: now,
      updated_at: now,
    });

    return { membershipId, ...(await this.getCourseWorkspace(user, group.course_code)) };
  }

  async requestJoin(user: PublicUser, groupId: string) {
    this.assertStudent(user);
    const group = await this.repo.findGroup(groupId);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');
    const config = await this.getConfigOrThrow(group.course_code);
    if (this.isDeadlinePassed(config)) {
      throw new ForbiddenException('انتهت مهلة الانضمام. يمكنك إرسال طلب نقل استثنائي للمدرّس.');
    }

    const existingJoined = await this.repo.findActiveJoined(group.course_code, user.userId);
    if (existingJoined) throw new ConflictException('أنت عضو فعلاً في مجموعة ضمن هذه المادة.');
    const dup = await this.repo.findPendingForGroupAndStudent(groupId, user.userId);
    if (dup) throw new ConflictException('لديك دعوة أو طلب انضمام قيد الانتظار لهذه المجموعة.');

    const now = new Date();
    const membershipId = `lm-${randomUUID().slice(0, 8)}`;
    await this.repo.insertMember({
      membership_id: membershipId,
      group_id: groupId,
      course_code: group.course_code,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      status: 'PENDING_JOIN',
      invited_by_user_id: null,
      note_ar: 'طلب انضمام بانتظار موافقة مؤسس المجموعة',
      created_at: now,
      updated_at: now,
    });

    return { membershipId, ...(await this.getCourseWorkspace(user, group.course_code)) };
  }

  async respondMembership(user: PublicUser, membershipId: string, body: { decision?: unknown }) {
    const m = await this.repo.findMembership(membershipId);
    if (!m) throw new NotFoundException('السجل غير موجود.');
    const group = await this.repo.findGroup(m.group_id);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');
    const config = await this.getConfigOrThrow(group.course_code);
    const instructor = this.isInstructor(user);

    if (!instructor && this.isDeadlinePassed(config)) {
      throw new ForbiddenException('انتهت مهلة قبول الدعوات أو تغيير الغروب.');
    }

    const decision = body.decision === 'ACCEPT' || body.decision === 'DECLINE' ? body.decision : null;
    if (!decision) throw new BadRequestException('القرار يجب أن يكون ACCEPT أو DECLINE.');

    // Permission check: INVITED -> only invited student (or instructor); PENDING_JOIN -> only leader (or instructor)
    if (m.status === 'INVITED' && user.userId !== m.student_user_id && !instructor) {
      throw new ForbiddenException('فقط الطالب المدعو يمكنه الرد على الدعوة.');
    }
    if (m.status === 'PENDING_JOIN' && user.userId !== group.leader_user_id && !instructor) {
      throw new ForbiddenException('فقط مؤسس المجموعة أو المدرّس يمكنه قبول/رفض طلب الانضمام.');
    }
    if (m.status !== 'INVITED' && m.status !== 'PENDING_JOIN') {
      throw new ConflictException('تم البتّ في هذا الطلب مسبقاً.');
    }

    const now = new Date();
    let cancelledCount = 0;

    if (decision === 'DECLINE') {
      await this.repo.updateMember(membershipId, { status: 'DECLINED', updated_at: now });
    } else {
      await this.repo.withTransaction(async (session) => {
        const members = await this.repo.listMembersByGroup(group.group_id, session);
        const joinedCount = members.filter((x) => x.status === 'JOINED' || x.status === 'LOCKED').length;
        if (!group.is_override && !instructor && joinedCount >= config.max_size) {
          throw new ConflictException('اكتملت سعة المجموعة القصوى.');
        }

        const alreadyJoined = await this.repo.findActiveJoined(group.course_code, m.student_user_id, session);
        if (alreadyJoined) {
          throw new ConflictException('الطالب عضو فعلي في مجموعة أخرى ضمن هذه المادة.');
        }

        await this.repo.updateMember(membershipId, { status: 'JOINED', updated_at: now }, session);
        cancelledCount = await this.repo.autoCancelOtherPending(
          group.course_code,
          m.student_user_id,
          membershipId,
          session,
        );
      });
    }

    return {
      cancelledAutoCount: cancelledCount,
      ...(await this.getCourseWorkspace(user, group.course_code)),
    };
  }

  async leaveGroup(user: PublicUser, groupId: string) {
    this.assertStudent(user);
    const group = await this.repo.findGroup(groupId);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');
    const config = await this.getConfigOrThrow(group.course_code);
    if (this.isDeadlinePassed(config)) {
      throw new ForbiddenException('انتهت المهلة؛ لا يمكنك مغادرة المجموعة مباشرة. أرسل طلب نقل استثنائي للمدرّس.');
    }

    await this.repo.withTransaction(async (session) => {
      const m = await this.repo.findActiveJoined(group.course_code, user.userId, session);
      if (!m || m.group_id !== groupId) {
        throw new NotFoundException('لست عضواً في هذه المجموعة.');
      }
      const now = new Date();
      await this.repo.updateMember(m.membership_id, { status: 'LEFT', updated_at: now }, session);

      if (group.leader_user_id === user.userId) {
        const remaining = (await this.repo.listMembersByGroup(groupId, session)).filter(
          (x) => x.status === 'JOINED' && x.student_user_id !== user.userId,
        );
        await this.repo.updateGroup(groupId, {
          leader_user_id: remaining[0]?.student_user_id ?? null,
          updated_at: now,
        }, session);
      }
    });

    return this.getCourseWorkspace(user, group.course_code);
  }

  async instructorAssignStudent(user: PublicUser, groupId: string, body: { studentUserId?: unknown }) {
    this.assertInstructor(user);
    const group = await this.repo.findGroup(groupId);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');
    const studentUserId = typeof body.studentUserId === 'string' ? body.studentUserId.trim() : '';
    const stu = await this.repo.findStudentById(studentUserId);
    if (!stu) throw new NotFoundException('حساب الطالب غير موجود.');

    const now = new Date();
    await this.repo.withTransaction(async (session) => {
      const prev = await this.repo.findActiveJoined(group.course_code, stu.user_id, session);
      if (prev) {
        await this.repo.updateMember(
          prev.membership_id,
          { status: 'REMOVED_BY_INSTRUCTOR', note_ar: 'نقل يدوي من المدرّس', updated_at: now },
          session,
        );
      }
      const mId = `lm-${randomUUID().slice(0, 8)}`;
      await this.repo.insertMember(
        {
          membership_id: mId,
          group_id: groupId,
          course_code: group.course_code,
          student_user_id: stu.user_id,
          student_name_ar: stu.display_name_ar,
          status: 'JOINED',
          invited_by_user_id: user.userId,
          note_ar: 'إضافة/نقل يدوي من المدرّس (بدون قيود)',
          created_at: now,
          updated_at: now,
        },
        session,
      );
      await this.repo.autoCancelOtherPending(group.course_code, stu.user_id, mId, session);
      await this.repo.appendAudit(
        {
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'LAB_STUDENT_OVERRIDE_ASSIGNED',
          entity_type: 'lab_groups',
          entity_id: groupId,
          outcome: 'ALLOWED',
          summary_ar: `إسناد/نقل يدوي للطالب ${stu.display_name_ar} إلى غروب ${group.title_ar}.`,
          created_at: now,
        },
        session,
      );
    });

    return this.getCourseWorkspace(user, group.course_code);
  }

  async updateProjectProposal(
    user: PublicUser,
    groupId: string,
    body: { projectTitleAr?: unknown; projectDescriptionAr?: unknown; submit?: unknown },
  ) {
    const group = await this.repo.findGroup(groupId);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');
    const instructor = this.isInstructor(user);

    if (!instructor) {
      this.assertStudent(user);
      const joined = await this.repo.findActiveJoined(group.course_code, user.userId);
      if (!joined || joined.group_id !== groupId) {
        throw new ForbiddenException('تعديل مقترح المشروع متاح لأعضاء الغروب فقط.');
      }
      if (group.project_status === 'ACCEPTED') {
        throw new ConflictException('تم قبول المشروع واعتماده من المدرّس؛ التعديل مقفول نهائياً.');
      }
    }

    const titleAr = typeof body.projectTitleAr === 'string' ? body.projectTitleAr.trim() : '';
    const descAr = typeof body.projectDescriptionAr === 'string' ? body.projectDescriptionAr.trim() : '';
    const nextStatus: ProjectProposalStatus = body.submit ? 'SUBMITTED' : group.project_status === 'ACCEPTED' ? 'ACCEPTED' : 'NOT_SUBMITTED';

    if (body.submit && (titleAr.length < 3 || descAr.length < 10)) {
      throw new BadRequestException('لإرسال المشروع للمراجعة يجب كتابة عنوان (3 أحرف+) ووصف (10 أحرف+).');
    }

    await this.repo.updateGroup(groupId, {
      project_title_ar: titleAr || null,
      project_description_ar: descAr || null,
      project_status: nextStatus,
      project_updated_at: new Date(),
      updated_at: new Date(),
    });

    return this.getCourseWorkspace(user, group.course_code);
  }

  async reviewProjectProposal(
    user: PublicUser,
    groupId: string,
    body: { decision?: unknown; feedbackAr?: unknown },
  ) {
    this.assertInstructor(user);
    const group = await this.repo.findGroup(groupId);
    if (!group) throw new NotFoundException('المجموعة غير موجودة.');

    const decision =
      body.decision === 'ACCEPTED' ||
      body.decision === 'REVISION_REQUESTED' ||
      body.decision === 'REJECTED' ||
      body.decision === 'REOPEN'
        ? body.decision
        : null;
    if (!decision) {
      throw new BadRequestException('القرار غير صالح (ACCEPTED / REVISION_REQUESTED / REJECTED / REOPEN).');
    }

    const feedbackAr = typeof body.feedbackAr === 'string' ? body.feedbackAr.trim() : '';
    if ((decision === 'REVISION_REQUESTED' || decision === 'REJECTED') && feedbackAr.length < 5) {
      throw new BadRequestException('ملاحظة المدرّس أو سبب الرفض إلزامي (5 أحرف على الأقل).');
    }

    const nextStatus: ProjectProposalStatus = decision === 'REOPEN' ? 'REVISION_REQUESTED' : decision;
    const now = new Date();
    await this.repo.updateGroup(groupId, {
      project_status: nextStatus,
      project_feedback_ar: feedbackAr || (decision === 'ACCEPTED' ? 'تم اعتماد المشروع وقفل التعديل.' : null),
      project_reviewed_by: user.userId,
      project_updated_at: now,
      updated_at: now,
    });

    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: `LAB_PROJECT_${decision}`,
      entity_type: 'lab_groups',
      entity_id: groupId,
      outcome: 'ALLOWED',
      summary_ar: `قرار المشروع لغروب ${group.title_ar}: ${decision}.`,
      created_at: now,
    });

    return this.getCourseWorkspace(user, group.course_code);
  }

  async createTransferRequest(
    user: PublicUser,
    courseCode: string,
    body: { toGroupId?: unknown; reasonAr?: unknown },
  ) {
    this.assertStudent(user);
    await this.getConfigOrThrow(courseCode);
    const toGroupId = typeof body.toGroupId === 'string' ? body.toGroupId.trim() : '';
    const reasonAr = typeof body.reasonAr === 'string' ? body.reasonAr.trim() : '';
    if (!toGroupId || reasonAr.length < 5) {
      throw new BadRequestException('المجموعة الهدف وسبب طلب النقل (5 أحرف+) مطلوبان.');
    }
    const target = await this.repo.findGroup(toGroupId);
    if (!target || target.course_code !== courseCode) {
      throw new NotFoundException('المجموعة الهدف غير موجودة في هذه المادة.');
    }
    const current = await this.repo.findActiveJoined(courseCode, user.userId);
    const now = new Date();
    await this.repo.insertTransfer({
      transfer_id: `trf-${randomUUID().slice(0, 8)}`,
      course_code: courseCode,
      student_user_id: user.userId,
      student_name_ar: user.displayNameAr,
      from_group_id: current?.group_id ?? null,
      to_group_id: toGroupId,
      reason_ar: reasonAr,
      status: 'PENDING',
      decision_note_ar: null,
      decided_by_user_id: null,
      decided_at: null,
      created_at: now,
    });

    return this.getCourseWorkspace(user, courseCode);
  }

  async decideTransferRequest(
    user: PublicUser,
    transferId: string,
    body: { decision?: unknown; decisionNoteAr?: unknown },
  ) {
    this.assertInstructor(user);
    const trf = await this.repo.findTransfer(transferId);
    if (!trf) throw new NotFoundException('طلب النقل غير موجود.');
    if (trf.status !== 'PENDING') throw new ConflictException('تم البتّ في هذا الطلب مسبقاً.');

    const decision = body.decision === 'APPROVED' || body.decision === 'REJECTED' ? body.decision : null;
    if (!decision) throw new BadRequestException('القرار يجب أن يكون APPROVED أو REJECTED.');

    const now = new Date();
    if (decision === 'APPROVED') {
      await this.instructorAssignStudent(user, trf.to_group_id, { studentUserId: trf.student_user_id });
    }
    await this.repo.updateTransfer(transferId, {
      status: decision,
      decision_note_ar: typeof body.decisionNoteAr === 'string' && body.decisionNoteAr.trim() ? body.decisionNoteAr.trim() : null,
      decided_by_user_id: user.userId,
      decided_at: now,
    });

    return this.getCourseWorkspace(user, trf.course_code);
  }
}
