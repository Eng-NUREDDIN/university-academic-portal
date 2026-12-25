import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicUser } from '../../auth/domain/auth.types.js';
import type {
  ActiveEnrollmentView,
  CourseCatalogItemView,
  CourseDoc,
  CourseEnrollmentDoc,
  CourseSectionDoc,
  SectionView,
} from '../domain/registration.types.js';
import { RegistrationRepository } from '../infrastructure/registration.repository.js';

function timeToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function sectionsOverlap(a: CourseSectionDoc, b: CourseSectionDoc): boolean {
  if (a.day_of_week !== b.day_of_week) return false;
  const aStart = timeToMinutes(a.start_time);
  const aEnd = timeToMinutes(a.end_time);
  const bStart = timeToMinutes(b.start_time);
  const bEnd = timeToMinutes(b.end_time);
  return aStart < bEnd && bStart < aEnd;
}

@Injectable()
export class RegistrationService {
  constructor(private readonly repo: RegistrationRepository) {}

  private assertActiveStudent(user: PublicUser): void {
    if (user.role !== 'ACT-03') {
      throw new ForbiddenException(
        'هذه العملية متاحة للطالب الحالي المقيّد رسمياً فقط (ACT-03). يجب استكمال اعتماد القيد أو استخدام حساب طالب حالي.',
      );
    }
  }

  private assertStaffManager(user: PublicUser): void {
    if (!['ACT-06', 'ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('صلاحية إدارة الطرح والشُّعب محصورة بموظفي الإدارة المخولين.');
    }
  }

  private async getTermOrThrow() {
    const term = await this.repo.findActiveTerm();
    if (!term) {
      throw new NotFoundException('لا يوجد فصل دراسي فعّال حالياً.');
    }
    return term;
  }

  private buildConflict(
    candidate: CourseSectionDoc,
    activeEnrollments: CourseEnrollmentDoc[],
    sectionMap: Map<string, CourseSectionDoc>,
    excludeCourseCode?: string,
  ): { hasConflict: boolean; conflictWith: string | null } {
    for (const enr of activeEnrollments) {
      if (excludeCourseCode && enr.course_code === excludeCourseCode) continue;
      const existing = sectionMap.get(enr.section_id);
      if (existing && sectionsOverlap(candidate, existing)) {
        return {
          hasConflict: true,
          conflictWith: `${existing.course_code} (شعبة ${existing.section_label})`,
        };
      }
    }
    return { hasConflict: false, conflictWith: null };
  }

  private buildCatalogPayload(
    term: Awaited<ReturnType<RegistrationService['getTermOrThrow']>>,
    courses: CourseDoc[],
    sections: CourseSectionDoc[],
    passedCodes: string[],
    activeEnrollments: CourseEnrollmentDoc[],
  ) {
    const passedSet = new Set(passedCodes);
    const sectionMap = new Map(sections.map((s) => [s.section_id, s]));
    const courseMap = new Map(courses.map((c) => [c.course_code, c]));
    const enrollmentByCourse = new Map(activeEnrollments.map((e) => [e.course_code, e]));

    const currentCredits = activeEnrollments.reduce((sum, enr) => {
      return sum + (courseMap.get(enr.course_code)?.credits ?? 0);
    }, 0);

    const catalog: CourseCatalogItemView[] = courses.map((course) => {
      const alreadyPassed = passedSet.has(course.course_code);
      const currentEnr = enrollmentByCourse.get(course.course_code) ?? null;
      const missingPrereqs = course.prerequisite_codes.filter((code) => !passedSet.has(code));
      const exceedsCredits = !currentEnr && currentCredits + course.credits > term.max_credits;

      const reasons: string[] = [];
      if (alreadyPassed) reasons.push('تم اجتياز هذا المقرر مسبقاً.');
      if (missingPrereqs.length > 0) {
        reasons.push(`متطلب سابق غير مكتمل: ${missingPrereqs.join('، ')}`);
      }
      if (currentEnr) reasons.push('أنت مسجّل حالياً في هذا المقرر.');
      if (!alreadyPassed && !currentEnr && exceedsCredits) {
        reasons.push(`تجاوز السقف الفصلي (${term.max_credits} ساعة معتمدة).`);
      }

      const courseEligible = !alreadyPassed && missingPrereqs.length === 0 && !currentEnr && !exceedsCredits;

      const courseSections: SectionView[] = sections
        .filter((s) => s.course_code === course.course_code)
        .map((sec) => {
          const availableSeats = Math.max(0, sec.capacity - sec.enrolled_count);
          const isCurrent = currentEnr?.section_id === sec.section_id;
          const conflict = this.buildConflict(
            sec,
            activeEnrollments,
            sectionMap,
            course.course_code,
          );

          let ineligibilityReason: string | null = null;
          if (!term.registration_window_open && !currentEnr) {
            ineligibilityReason = 'نافذة التسجيل مغلقة حالياً.';
          } else if (isCurrent) {
            ineligibilityReason = 'شعبتك الحالية.';
          } else if (sec.status !== 'OPEN') {
            ineligibilityReason = 'الشعبة مغلقة إدارياً.';
          } else if (availableSeats <= 0) {
            ineligibilityReason = 'الشعبة ممتلئة (لا توجد مقاعد متاحة).';
          } else if (conflict.hasConflict) {
            ineligibilityReason = `تعارض زمني مع ${conflict.conflictWith}.`;
          } else if (!courseEligible && !currentEnr) {
            ineligibilityReason = reasons[0] ?? 'غير مؤهل للتسجيل.';
          }

          const canEnroll = !currentEnr && courseEligible && ineligibilityReason === null;

          return {
            sectionId: sec.section_id,
            courseCode: sec.course_code,
            sectionLabel: sec.section_label,
            instructorNameAr: sec.instructor_name_ar,
            roomCode: sec.room_code,
            dayOfWeek: sec.day_of_week,
            startTime: sec.start_time,
            endTime: sec.end_time,
            capacity: sec.capacity,
            enrolledCount: sec.enrolled_count,
            availableSeats,
            status: sec.status,
            hasTimeConflict: conflict.hasConflict,
            conflictWithCourse: conflict.conflictWith,
            isCurrentEnrollment: isCurrent,
            canEnroll,
            ineligibilityReason,
          };
        });

      return {
        courseCode: course.course_code,
        titleAr: course.title_ar,
        credits: course.credits,
        yearLevel: course.year_level,
        prerequisiteCodes: course.prerequisite_codes,
        descriptionAr: course.description_ar,
        alreadyPassed,
        currentlyEnrolled: Boolean(currentEnr),
        enrolledSectionId: currentEnr?.section_id ?? null,
        enrolledEnrollmentId: currentEnr?.enrollment_id ?? null,
        swapCount: currentEnr?.swap_count ?? 0,
        eligible: courseEligible,
        reasons,
        sections: courseSections,
      };
    });

    const enrollments: ActiveEnrollmentView[] = activeEnrollments
      .map((enr) => {
        const course = courseMap.get(enr.course_code);
        const sec = sectionMap.get(enr.section_id);
        if (!course || !sec) return null;
        return {
          enrollmentId: enr.enrollment_id,
          courseCode: course.course_code,
          courseTitleAr: course.title_ar,
          credits: course.credits,
          sectionId: sec.section_id,
          sectionLabel: sec.section_label,
          instructorNameAr: sec.instructor_name_ar,
          roomCode: sec.room_code,
          dayOfWeek: sec.day_of_week,
          startTime: sec.start_time,
          endTime: sec.end_time,
          swapCount: enr.swap_count,
          maxSwaps: term.max_swaps_per_course,
        };
      })
      .filter((x): x is ActiveEnrollmentView => x !== null);

    return {
      term: {
        termId: term.term_id,
        titleAr: term.title_ar,
        academicYear: term.academic_year,
        registrationWindowOpen: term.registration_window_open,
        addDropWindowOpen: term.add_drop_window_open,
        maxCredits: term.max_credits,
        maxSwapsPerCourse: term.max_swaps_per_course,
        isSyntheticDemo: term.is_synthetic_demo,
      },
      summary: {
        currentCredits,
        maxCredits: term.max_credits,
        enrolledCoursesCount: enrollments.length,
        passedCoursesCodes: passedCodes,
      },
      enrollments,
      courses: catalog,
    };
  }

  async getStudentCatalog(user: PublicUser) {
    this.assertActiveStudent(user);
    const term = await this.getTermOrThrow();
    const [courses, sections, passedCodes, activeEnrollments] = await Promise.all([
      this.repo.listCourses(),
      this.repo.listSectionsByTerm(term.term_id),
      this.repo.listPassedCourseCodes(user.userId),
      this.repo.listActiveEnrollments(term.term_id, user.userId),
    ]);
    return this.buildCatalogPayload(term, courses, sections, passedCodes, activeEnrollments);
  }

  async enroll(user: PublicUser, body: { sectionId?: unknown }, idempotencyKey?: string) {
    this.assertActiveStudent(user);
    const sectionId = typeof body.sectionId === 'string' ? body.sectionId.trim() : '';
    if (!sectionId) {
      throw new BadRequestException('معرّف الشعبة مطلوب.');
    }

    const cleanIdempKey = typeof idempotencyKey === 'string' ? idempotencyKey.trim() : '';
    if (cleanIdempKey) {
      const existing = await this.repo.findIdempotency(cleanIdempKey, user.userId, `ENROLL:${sectionId}`);
      if (existing) {
        const catalog = await this.getStudentCatalog(user);
        return {
          ...(existing.response_json as Record<string, unknown>),
          replayed: true,
          messageAr: 'تمت معالجة هذا الطلب مسبقاً (حماية Idempotency-Key). لم يُحجز مقعد إضافي.',
          ...catalog,
        };
      }
    }

    const enrolledId = await this.repo.withTransaction(async (session) => {
      const term = await this.repo.findActiveTerm(session);
      if (!term) throw new NotFoundException('لا يوجد فصل دراسي فعّال حالياً.');
      if (!term.registration_window_open) {
        throw new ForbiddenException('نافذة التسجيل مغلقة حالياً.');
      }

      const section = await this.repo.findSectionById(sectionId, session);
      if (!section || section.term_id !== term.term_id) {
        throw new NotFoundException('الشعبة المطلوبة غير موجودة في الفصل الحالي.');
      }

      const course = await this.repo.findCourseByCode(section.course_code, session);
      if (!course) {
        throw new NotFoundException('المقرر غير موجود.');
      }

      const [passedCodes, activeEnrollments, termSections, allCourses] = await Promise.all([
        this.repo.listPassedCourseCodes(user.userId, session),
        this.repo.listActiveEnrollments(term.term_id, user.userId, session),
        this.repo.listSectionsByTerm(term.term_id, session),
        this.repo.listCourses(session),
      ]);

      const passedSet = new Set(passedCodes);
      if (passedSet.has(course.course_code)) {
        throw new ConflictException('تم اجتياز هذا المقرر مسبقاً.');
      }
      const missingPrereqs = course.prerequisite_codes.filter((c) => !passedSet.has(c));
      if (missingPrereqs.length > 0) {
        throw new ConflictException(`المتطلب السابق غير مكتمل: ${missingPrereqs.join('، ')}`);
      }
      if (activeEnrollments.some((e) => e.course_code === course.course_code)) {
        throw new ConflictException('أنت مسجّل حالياً في هذا المقرر.');
      }

      const courseMap = new Map(allCourses.map((c) => [c.course_code, c]));
      const currentCredits = activeEnrollments.reduce((sum, e) => sum + (courseMap.get(e.course_code)?.credits ?? 0), 0);
      if (currentCredits + course.credits > term.max_credits) {
        throw new ConflictException(`تجاوز السقف الفصلي المسموح (${term.max_credits} ساعة معتمدة).`);
      }

      const sectionMap = new Map(termSections.map((s) => [s.section_id, s]));
      const conflict = this.buildConflict(section, activeEnrollments, sectionMap);
      if (conflict.hasConflict) {
        throw new ConflictException(`يوجد تعارض زمني مع المقرر ${conflict.conflictWith}.`);
      }

      const reserved = await this.repo.tryReserveSeat(section.section_id, session);
      if (!reserved) {
        throw new ConflictException('اكتملت سعة الشعبة المطلوبة أو تم إغلاقها، ولم يُحجز مقعد.');
      }

      const now = new Date();
      const enrollmentId = `enr-${randomUUID().slice(0, 8)}`;
      await this.repo.insertEnrollment(
        {
          enrollment_id: enrollmentId,
          term_id: term.term_id,
          user_id: user.userId,
          course_code: course.course_code,
          section_id: section.section_id,
          status: 'ENROLLED',
          swap_count: 0,
          created_at: now,
          updated_at: now,
        },
        session,
      );

      await this.repo.appendAudit(
        {
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'REGISTRATION_ENROLLED',
          entity_type: 'course_enrollments',
          entity_id: enrollmentId,
          outcome: 'ALLOWED',
          summary_ar: `تسجيل مقرر ${course.course_code} في الشعبة ${section.section_label}.`,
          created_at: now,
        },
        session,
      );

      if (cleanIdempKey) {
        await this.repo.saveIdempotency(
          {
            key: cleanIdempKey,
            user_id: user.userId,
            operation: `ENROLL:${sectionId}`,
            response_json: { enrollmentId, sectionId, courseCode: course.course_code, replayed: false },
            created_at: now,
          },
          session,
        );
      }

      return enrollmentId;
    });

    const catalog = await this.getStudentCatalog(user);
    return {
      enrollmentId: enrolledId,
      messageAr: 'تم تثبيت تسجيلك وحجز المقعد بنجاح ضمن معاملة ذرّية.',
      ...catalog,
    };
  }

  async swapSection(user: PublicUser, body: { enrollmentId?: unknown; targetSectionId?: unknown }) {
    this.assertActiveStudent(user);
    const enrollmentId = typeof body.enrollmentId === 'string' ? body.enrollmentId.trim() : '';
    const targetSectionId = typeof body.targetSectionId === 'string' ? body.targetSectionId.trim() : '';
    if (!enrollmentId || !targetSectionId) {
      throw new BadRequestException('معرّف التسجيل الحالي ومعرّف الشعبة الهدف مطلوبان.');
    }

    await this.repo.withTransaction(async (session) => {
      const term = await this.repo.findActiveTerm(session);
      if (!term) throw new NotFoundException('لا يوجد فصل دراسي فعّال حالياً.');
      if (!term.add_drop_window_open) {
        throw new ForbiddenException('نافذة تبديل الشُّعب مغلقة حالياً. يمكنك رفع طلب استثناء عند فتحه.');
      }

      const enrollment = await this.repo.findEnrollmentById(enrollmentId, user.userId, session);
      if (!enrollment) {
        throw new NotFoundException('التسجيل الحالي غير موجود.');
      }
      if (enrollment.swap_count >= term.max_swaps_per_course) {
        throw new ConflictException(`تم الوصول إلى الحد الأقصى لعدد التبديلات (${term.max_swaps_per_course}).`);
      }
      if (enrollment.section_id === targetSectionId) {
        throw new BadRequestException('الشعبة الهدف هي شعبتك الحالية نفسها.');
      }

      const targetSection = await this.repo.findSectionById(targetSectionId, session);
      if (!targetSection || targetSection.term_id !== term.term_id || targetSection.course_code !== enrollment.course_code) {
        throw new BadRequestException('الشعبة الهدف لا تنتمي إلى نفس المقرر في الفصل الحالي.');
      }

      const [activeEnrollments, termSections] = await Promise.all([
        this.repo.listActiveEnrollments(term.term_id, user.userId, session),
        this.repo.listSectionsByTerm(term.term_id, session),
      ]);
      const sectionMap = new Map(termSections.map((s) => [s.section_id, s]));
      const conflict = this.buildConflict(targetSection, activeEnrollments, sectionMap, enrollment.course_code);
      if (conflict.hasConflict) {
        throw new ConflictException(
          `تعذّر التبديل بسبب تعارض زمني مع ${conflict.conflictWith}؛ بقي مقعدك الحالي محفوظاً دون تغيير.`,
        );
      }

      // UC-07 Atomic Swap: Reserve TARGET FIRST! If full/closed, abort and old seat stays untouched.
      const reservedTarget = await this.repo.tryReserveSeat(targetSection.section_id, session);
      if (!reservedTarget) {
        throw new ConflictException(
          'تعذّر التبديل لأن الشعبة الهدف ممتلئة أو مغلقة؛ بقي مقعدك الحالي محفوظاً بالكامل دون تغيير.',
        );
      }

      await this.repo.releaseSeat(enrollment.section_id, session);
      await this.repo.switchEnrollmentSection(enrollment.enrollment_id, targetSection.section_id, session);

      await this.repo.appendAudit(
        {
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'REGISTRATION_SECTION_SWAPPED',
          entity_type: 'course_enrollments',
          entity_id: enrollment.enrollment_id,
          outcome: 'ALLOWED',
          summary_ar: `تبديل ذري لمقرر ${enrollment.course_code} من ${enrollment.section_id} إلى ${targetSection.section_id}.`,
          created_at: new Date(),
        },
        session,
      );
    });

    const catalog = await this.getStudentCatalog(user);
    return {
      messageAr: 'تم تبديل الشعبة بنجاح ضمن معاملة ذرّية متكاملة.',
      ...catalog,
    };
  }

  async dropEnrollment(user: PublicUser, enrollmentId: string) {
    this.assertActiveStudent(user);
    if (!enrollmentId.trim()) {
      throw new BadRequestException('معرّف التسجيل مطلوب.');
    }

    await this.repo.withTransaction(async (session) => {
      const term = await this.repo.findActiveTerm(session);
      if (!term) throw new NotFoundException('لا يوجد فصل دراسي فعّال حالياً.');
      if (!term.add_drop_window_open) {
        throw new ForbiddenException('نافذة السحب والإضافة مغلقة حالياً.');
      }

      const enrollment = await this.repo.findEnrollmentById(enrollmentId, user.userId, session);
      if (!enrollment) {
        throw new NotFoundException('التسجيل غير موجود أو تم سحبه مسبقاً.');
      }

      await this.repo.markEnrollmentDropped(enrollment.enrollment_id, session);
      await this.repo.releaseSeat(enrollment.section_id, session);

      await this.repo.appendAudit(
        {
          audit_id: `aud-${randomUUID().slice(0, 8)}`,
          actor_user_id: user.userId,
          actor_role: user.role,
          action: 'REGISTRATION_DROPPED',
          entity_type: 'course_enrollments',
          entity_id: enrollment.enrollment_id,
          outcome: 'ALLOWED',
          summary_ar: `سحب مقرر ${enrollment.course_code} وتحرير المقعد في ${enrollment.section_id}.`,
          created_at: new Date(),
        },
        session,
      );
    });

    const catalog = await this.getStudentCatalog(user);
    return {
      messageAr: 'تم سحب المقرر وتحرير المقعد بنجاح.',
      ...catalog,
    };
  }

  async getManagementOfferings(user: PublicUser) {
    this.assertStaffManager(user);
    const term = await this.getTermOrThrow();
    const [courses, sections] = await Promise.all([
      this.repo.listCourses(),
      this.repo.listSectionsByTerm(term.term_id),
    ]);
    const courseMap = new Map(courses.map((c) => [c.course_code, c]));

    return {
      term: {
        termId: term.term_id,
        titleAr: term.title_ar,
        academicYear: term.academic_year,
        registrationWindowOpen: term.registration_window_open,
        addDropWindowOpen: term.add_drop_window_open,
        maxCredits: term.max_credits,
        maxSwapsPerCourse: term.max_swaps_per_course,
        isSyntheticDemo: term.is_synthetic_demo,
      },
      sections: sections.map((sec) => ({
        sectionId: sec.section_id,
        courseCode: sec.course_code,
        courseTitleAr: courseMap.get(sec.course_code)?.title_ar ?? sec.course_code,
        credits: courseMap.get(sec.course_code)?.credits ?? 0,
        sectionLabel: sec.section_label,
        instructorNameAr: sec.instructor_name_ar,
        roomCode: sec.room_code,
        dayOfWeek: sec.day_of_week,
        startTime: sec.start_time,
        endTime: sec.end_time,
        capacity: sec.capacity,
        enrolledCount: sec.enrolled_count,
        availableSeats: Math.max(0, sec.capacity - sec.enrolled_count),
        status: sec.status,
      })),
    };
  }

  async updateSectionCapacity(
    user: PublicUser,
    sectionId: string,
    body: { capacity?: unknown; status?: unknown },
  ) {
    this.assertStaffManager(user);
    const section = await this.repo.findSectionById(sectionId);
    if (!section) {
      throw new NotFoundException('الشعبة غير موجودة.');
    }

    const update: Partial<Pick<CourseSectionDoc, 'capacity' | 'status'>> = {};
    if (body.capacity !== undefined) {
      const cap = Number(body.capacity);
      if (!Number.isInteger(cap) || cap < section.enrolled_count || cap < 1) {
        throw new BadRequestException(
          `السعة الجديدة يجب أن تكون عدداً صحيحاً لا يقل عن عدد المسجلين الحاليين (${section.enrolled_count}).`,
        );
      }
      update.capacity = cap;
    }
    if (body.status === 'OPEN' || body.status === 'CLOSED') {
      update.status = body.status;
    }

    if (Object.keys(update).length === 0) {
      throw new BadRequestException('لا توجد تعديلات صالحة لتطبيقها.');
    }

    await this.repo.updateSectionConfig(sectionId, update);
    await this.repo.appendAudit({
      audit_id: `aud-${randomUUID().slice(0, 8)}`,
      actor_user_id: user.userId,
      actor_role: user.role,
      action: 'SECTION_CONFIG_UPDATED',
      entity_type: 'course_sections',
      entity_id: sectionId,
      outcome: 'ALLOWED',
      summary_ar: `تحديث إعدادات الشعبة ${sectionId}.`,
      created_at: new Date(),
    });

    return this.getManagementOfferings(user);
  }

  async updateWindows(
    user: PublicUser,
    body: { registrationWindowOpen?: unknown; addDropWindowOpen?: unknown },
  ) {
    if (!['ACT-07', 'ACT-08'].includes(user.role)) {
      throw new ForbiddenException('تعديل نوافذ التسجيل والسحب والإضافة محصور بـ ACT-07 أو ACT-08.');
    }
    const term = await this.getTermOrThrow();
    const update: { registration_window_open?: boolean; add_drop_window_open?: boolean } = {};
    if (typeof body.registrationWindowOpen === 'boolean') {
      update.registration_window_open = body.registrationWindowOpen;
    }
    if (typeof body.addDropWindowOpen === 'boolean') {
      update.add_drop_window_open = body.addDropWindowOpen;
    }
    if (Object.keys(update).length === 0) {
      throw new BadRequestException('يرجى تحديد حالة نافذة واحدة على الأقل.');
    }
    await this.repo.updateTermWindows(term.term_id, update);
    return this.getManagementOfferings(user);
  }
}
