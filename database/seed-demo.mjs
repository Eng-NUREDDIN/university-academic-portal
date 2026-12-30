import { randomBytes, scryptSync } from 'node:crypto';
import { MongoClient } from 'mongodb';

const uri = (process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/academic_portal?replicaSet=rs0&directConnection=true').trim();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo@2026!';

function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

const demoAccounts = [
  {
    user_id: 'demo-act-02',
    username: 'new.student',
    email: 'new.student@demo.portal.local',
    display_name_ar: 'سارة الأحمد (طالب مستجد — تجريبي)',
    primary_actor_role: 'ACT-02',
  },
  {
    user_id: 'demo-act-03',
    username: 'student',
    email: 'student@demo.portal.local',
    display_name_ar: 'عمر الخطيب (طالب حالي — تجريبي)',
    primary_actor_role: 'ACT-03',
  },
  {
    user_id: 'demo-act-04',
    username: 'graduate',
    email: 'graduate@demo.portal.local',
    display_name_ar: 'رامي الحسن (خريج — تجريبي)',
    primary_actor_role: 'ACT-04',
  },
  {
    user_id: 'demo-act-05',
    username: 'teacher',
    email: 'teacher@demo.portal.local',
    display_name_ar: 'د. مازن العلي (مدرّس — تجريبي)',
    primary_actor_role: 'ACT-05',
  },
  {
    user_id: 'demo-act-06',
    username: 'reviewer',
    email: 'reviewer@demo.portal.local',
    display_name_ar: 'منى الدرويش (موظفة مراجعة — تجريبي)',
    primary_actor_role: 'ACT-06',
  },
  {
    user_id: 'demo-act-07',
    username: 'approver',
    email: 'approver@demo.portal.local',
    display_name_ar: 'د. خالد العمر (معتمد نهائي — تجريبي)',
    primary_actor_role: 'ACT-07',
  },
  {
    user_id: 'demo-act-08',
    username: 'admin',
    email: 'admin@demo.portal.local',
    display_name_ar: 'نور الدين حمودة (مسؤول حوكمة — تجريبي)',
    primary_actor_role: 'ACT-08',
  },
];

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
try {
  await client.connect();
  const db = client.db();
  const users = db.collection('user_accounts');
  await users.createIndex({ username: 1 }, { unique: true, name: 'uk_user_username' });
  await users.createIndex({ email: 1 }, { unique: true, name: 'uk_user_email' });

  const now = new Date();
  for (const acc of demoAccounts) {
    await users.updateOne(
      { username: acc.username },
      {
        $set: {
          user_id: acc.user_id,
          email: acc.email,
          display_name_ar: acc.display_name_ar,
          primary_actor_role: acc.primary_actor_role,
          password_hash: hashPassword(DEMO_PASSWORD),
          account_status: 'ACTIVE',
          is_synthetic_demo: true,
        },
        $setOnInsert: {
          session_version: 1,
          created_at: now,
        },
      },
      { upsert: true },
    );
  }

  // S03 Synthetic Admission Referral + Draft/Submitted Application for demo-act-02
  await db.collection('central_referrals').updateOne(
    { referral_id: 'ref-2026-001' },
    {
      $setOnInsert: {
        referral_id: 'ref-2026-001',
        referral_no: 'REF-2026-001',
        academic_year: '2026-2027',
        full_name_ar: 'سارة الأحمد',
        admission_category: 'مفاضلة عامة — تجريبي',
        national_id_masked: '•••••••4821',
        status: 'CLAIMED',
      },
    },
    { upsert: true },
  );

  await db.collection('service_requests').updateOne(
    { request_id: 'req-adm-0001' },
    {
      $setOnInsert: {
        request_id: 'req-adm-0001',
        request_no: 'REQ-2026-0001',
        request_type: 'ADMISSION',
        requester_user_id: 'demo-act-02',
        status: 'DRAFT',
        is_reply_open: true,
        created_at: now,
        updated_at: now,
      },
    },
    { upsert: true },
  );

  await db.collection('admission_applications').updateOne(
    { application_id: 'app-adm-0001' },
    {
      $setOnInsert: {
        application_id: 'app-adm-0001',
        request_id: 'req-adm-0001',
        request_no: 'REQ-2026-0001',
        referral_id: 'ref-2026-001',
        applicant_user_id: 'demo-act-02',
        applicant_name_ar: 'سارة الأحمد',
        status: 'DRAFT',
        university_no: null,
        approved_by_user_id: null,
        approved_by_name_ar: null,
        approved_at: null,
        created_at: now,
        updated_at: now,
      },
    },
    { upsert: true },
  );

  const docItems = [
    {
      app_doc_item_id: 'doc-adm-01',
      doc_code: 'REFERRAL_CARD',
      doc_title_ar: 'بطاقة الإحالة / القبول المركزي',
      is_required: true,
      requires_physical_original: true,
      digital_status: 'UPLOADED',
      file_name: 'referral-card-demo.pdf',
      file_size_kb: 310,
      version_no: 1,
      uploaded_at: now,
    },
    {
      app_doc_item_id: 'doc-adm-02',
      doc_code: 'HIGH_SCHOOL_CERT',
      doc_title_ar: 'الشهادة الثانوية العامة (الفرع العلمي)',
      is_required: true,
      requires_physical_original: true,
      digital_status: 'UPLOADED',
      file_name: 'baccalaureate-demo.pdf',
      file_size_kb: 520,
      version_no: 1,
      uploaded_at: now,
    },
    {
      app_doc_item_id: 'doc-adm-03',
      doc_code: 'NATIONAL_ID',
      doc_title_ar: 'صورة الهوية الوطنية',
      is_required: true,
      requires_physical_original: true,
      digital_status: 'NOT_UPLOADED',
      file_name: null,
      file_size_kb: null,
      version_no: 0,
      uploaded_at: null,
    },
    {
      app_doc_item_id: 'doc-adm-04',
      doc_code: 'PERSONAL_PHOTO',
      doc_title_ar: 'صورة شخصية رسمية',
      is_required: true,
      requires_physical_original: false,
      digital_status: 'NOT_UPLOADED',
      file_name: null,
      file_size_kb: null,
      version_no: 0,
      uploaded_at: null,
    },
  ];

  for (const item of docItems) {
    await db.collection('application_doc_items').updateOne(
      { app_doc_item_id: item.app_doc_item_id },
      {
        $setOnInsert: {
          ...item,
          application_id: 'app-adm-0001',
          original_status: item.requires_physical_original ? 'PENDING_DELIVERY' : 'NOT_REQUIRED',
          updated_after_review: false,
          rejection_reason: null,
        },
      },
      { upsert: true },
    );
  }

  await db.collection('request_visible_replies').updateOne(
    { reply_id: 'rep-seed-001' },
    {
      $setOnInsert: {
        reply_id: 'rep-seed-001',
        request_id: 'req-adm-0001',
        sender_user_id: 'demo-act-06',
        sender_name_ar: 'منى الدرويش (موظفة مراجعة — تجريبي)',
        sender_role: 'ACT-06',
        body: 'أهلاً بكِ في بوابة الطالب. يرجى استكمال رفع الوثائق المتبقية ثم إرسال الطلب للمراجعة الإلكترونية الأولية.',
        requires_student_action: true,
        created_at: now,
      },
    },
    { upsert: true },
  );

  await db.collection('request_internal_notes').updateOne(
    { note_id: 'note-seed-001' },
    {
      $setOnInsert: {
        note_id: 'note-seed-001',
        request_id: 'req-adm-0001',
        author_user_id: 'demo-act-06',
        author_name_ar: 'منى الدرويش (موظفة مراجعة — تجريبي)',
        author_role: 'ACT-06',
        body: 'ملاحظة داخلية معزولة: تم التحقق من تطابق رقم الإحالة مع دفعة الاستيراد المحلية REF-2026-001.',
        created_at: now,
      },
    },
    { upsert: true },
  );

  // S04-S05 Synthetic Academic Term, Courses, Sections & Student History
  await db.collection('academic_terms').updateOne(
    { term_id: 'term-2026-1' },
    {
      $setOnInsert: {
        term_id: 'term-2026-1',
        title_ar: 'الفصل الدراسي الأول (2026–2027) — تجريبي',
        academic_year: '2026-2027',
        is_active: true,
        registration_window_open: true,
        add_drop_window_open: true,
        max_credits: 18,
        max_swaps_per_course: 3,
        is_synthetic_demo: true,
      },
    },
    { upsert: true },
  );

  const demoCourses = [
    {
      course_id: 'crs-cs101',
      course_code: 'CS101',
      title_ar: 'مبادئ البرمجة وهيكلة الخوارزميات',
      credits: 4,
      year_level: 1,
      prerequisite_codes: [],
      description_ar: 'مقرر أساسي يغطي المنطق البرمجي وهياكل التحكم الأساسية.',
    },
    {
      course_id: 'crs-math101',
      course_code: 'MATH101',
      title_ar: 'التحليل الرياضي (1)',
      credits: 3,
      year_level: 1,
      prerequisite_codes: [],
      description_ar: 'التفاضل والتكامل وتطبيقاتهما في الهندسة المعلوماتية.',
    },
    {
      course_id: 'crs-cs102',
      course_code: 'CS102',
      title_ar: 'البرمجة كائنية التوجه',
      credits: 4,
      year_level: 2,
      prerequisite_codes: ['CS101'],
      description_ar: 'مفاهيم الأصناف والوراثة وتعدد الأشكال وتصميم البرمجيات.',
    },
    {
      course_id: 'crs-stat201',
      course_code: 'STAT201',
      title_ar: 'الاحتمالات والإحصاء الهندسي',
      credits: 3,
      year_level: 2,
      prerequisite_codes: ['MATH101'],
      description_ar: 'التوزيعات الاحتمالية واختبارات الفرضيات الهندسية.',
    },
    {
      course_id: 'crs-cs201',
      course_code: 'CS201',
      title_ar: 'بنى المعطيات والخوارزميات',
      credits: 4,
      year_level: 2,
      prerequisite_codes: ['CS102'],
      description_ar: 'الأشجار والرسوم البيانية وتحليل التعقيد الزمني.',
    },
  ];

  for (const c of demoCourses) {
    await db.collection('courses').updateOne(
      { course_code: c.course_code },
      { $setOnInsert: c },
      { upsert: true },
    );
  }

  const demoSections = [
    {
      section_id: 'sec-cs102-a',
      term_id: 'term-2026-1',
      course_code: 'CS102',
      section_label: 'A',
      instructor_name_ar: 'د. مازن العلي (تجريبي)',
      room_code: 'ITE-101',
      day_of_week: 'الأحد',
      start_time: '09:00',
      end_time: '10:30',
      capacity: 30,
      enrolled_count: 18,
      status: 'OPEN',
    },
    {
      section_id: 'sec-cs102-b',
      term_id: 'term-2026-1',
      course_code: 'CS102',
      section_label: 'B',
      instructor_name_ar: 'د. ليلى السالم (تجريبي)',
      room_code: 'ITE-102',
      day_of_week: 'الاثنين',
      start_time: '11:00',
      end_time: '12:30',
      capacity: 25,
      enrolled_count: 24,
      status: 'OPEN',
    },
    {
      section_id: 'sec-cs102-c',
      term_id: 'term-2026-1',
      course_code: 'CS102',
      section_label: 'C',
      instructor_name_ar: 'د. طارق النعيمي (تجريبي)',
      room_code: 'ITE-104',
      day_of_week: 'الثلاثاء',
      start_time: '13:00',
      end_time: '14:30',
      capacity: 20,
      enrolled_count: 20,
      status: 'OPEN',
    },
    {
      section_id: 'sec-stat201-a',
      term_id: 'term-2026-1',
      course_code: 'STAT201',
      section_label: 'A',
      instructor_name_ar: 'د. هدى الشامي (تجريبي)',
      room_code: 'ITE-201',
      day_of_week: 'الأربعاء',
      start_time: '10:00',
      end_time: '11:30',
      capacity: 30,
      enrolled_count: 12,
      status: 'OPEN',
    },
    {
      section_id: 'sec-stat201-b',
      term_id: 'term-2026-1',
      course_code: 'STAT201',
      section_label: 'B',
      instructor_name_ar: 'د. هدى الشامي (تجريبي)',
      room_code: 'ITE-203',
      day_of_week: 'الأحد',
      start_time: '09:30',
      end_time: '11:00',
      capacity: 30,
      enrolled_count: 8,
      status: 'OPEN',
    },
    {
      section_id: 'sec-cs201-a',
      term_id: 'term-2026-1',
      course_code: 'CS201',
      section_label: 'A',
      instructor_name_ar: 'د. مازن العلي (تجريبي)',
      room_code: 'ITE-301',
      day_of_week: 'الخميس',
      start_time: '09:00',
      end_time: '10:30',
      capacity: 28,
      enrolled_count: 5,
      status: 'OPEN',
    },
  ];

  for (const s of demoSections) {
    await db.collection('course_sections').updateOne(
      { section_id: s.section_id },
      { $setOnInsert: s },
      { upsert: true },
    );
  }

  for (const code of ['CS101', 'MATH101']) {
    await db.collection('student_passed_courses').updateOne(
      { user_id: 'demo-act-03', course_code: code },
      { $setOnInsert: { user_id: 'demo-act-03', course_code: code, passed_term_id: 'term-2025-2' } },
      { upsert: true },
    );
  }

  // S06-S07 Synthetic Workgroups (UC-15)
  await db.collection('workgroups').updateOne(
    { workgroup_id: 'wg-cs102-g1' },
    {
      $setOnInsert: {
        workgroup_id: 'wg-cs102-g1',
        section_id: 'sec-cs102-a',
        course_code: 'CS102',
        title_ar: 'فريق التصميم الكائني (1)',
        max_members: 4,
        coordinator_user_id: null,
        created_by_user_id: 'demo-act-05',
        members: [],
        created_at: now,
      },
    },
    { upsert: true },
  );
  await db.collection('workgroups').updateOne(
    { workgroup_id: 'wg-cs102-g2' },
    {
      $setOnInsert: {
        workgroup_id: 'wg-cs102-g2',
        section_id: 'sec-cs102-a',
        course_code: 'CS102',
        title_ar: 'فريق بنى البيانات المصغّرة (2)',
        max_members: 3,
        coordinator_user_id: null,
        created_by_user_id: 'demo-act-05',
        members: [],
        created_at: now,
      },
    },
    { upsert: true },
  );

  // S08-S09 Synthetic Grades (1 PUBLISHED, 1 DRAFT hidden from student, 1 graduate PUBLISHED)
  await db.collection('student_grades').updateOne(
    { grade_id: 'grd-demo-cs101' },
    {
      $setOnInsert: {
        grade_id: 'grd-demo-cs101',
        term_id: 'term-2025-2',
        course_code: 'CS101',
        course_title_ar: 'مبادئ البرمجة وهيكلة الخوارزميات',
        student_user_id: 'demo-act-03',
        student_name_ar: 'عمر الخطيب (طالب حالي — تجريبي)',
        numeric_score: 88,
        letter_label: 'A',
        status: 'PUBLISHED',
        entered_by_user_id: 'demo-act-05',
        reviewed_by_user_id: 'demo-act-06',
        published_by_user_id: 'demo-act-07',
        published_at: now,
        updated_at: now,
      },
    },
    { upsert: true },
  );
  await db.collection('student_grades').updateOne(
    { grade_id: 'grd-demo-cs102-draft' },
    {
      $setOnInsert: {
        grade_id: 'grd-demo-cs102-draft',
        term_id: 'term-2026-1',
        course_code: 'CS102',
        course_title_ar: 'البرمجة كائنية التوجه',
        student_user_id: 'demo-act-03',
        student_name_ar: 'عمر الخطيب (طالب حالي — تجريبي)',
        numeric_score: 72,
        letter_label: 'B',
        status: 'DRAFT',
        entered_by_user_id: 'demo-act-05',
        reviewed_by_user_id: null,
        published_by_user_id: null,
        published_at: null,
        updated_at: now,
      },
    },
    { upsert: true },
  );
  await db.collection('student_grades').updateOne(
    { grade_id: 'grd-demo-grad-proj' },
    {
      $setOnInsert: {
        grade_id: 'grd-demo-grad-proj',
        term_id: 'term-2025-2',
        course_code: 'PROJ401',
        course_title_ar: 'مشروع التخرج التخصصي',
        student_user_id: 'demo-act-04',
        student_name_ar: 'رامي الحسن (خريج — تجريبي)',
        numeric_score: 92,
        letter_label: 'A+',
        status: 'PUBLISHED',
        entered_by_user_id: 'demo-act-05',
        reviewed_by_user_id: 'demo-act-06',
        published_by_user_id: 'demo-act-07',
        published_at: now,
        updated_at: now,
      },
    },
    { upsert: true },
  );

  // S12 Synthetic Lab Course Config (has_lab = true)
  const twoWeeksAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  await db.collection('lab_group_configs').updateOne(
    { course_code: 'CS102' },
    {
      $setOnInsert: {
        course_code: 'CS102',
        course_title_ar: 'البرمجة كائنية التوجه (عملي ومشروع)',
        has_lab: true,
        min_size: 2,
        max_size: 4,
        instructions_ar: 'يرجى تشكيل مجموعات من طالبَين إلى 4 طلاب قبل انتهاء المهلة، ثم كتابة اسم المشروع ووصفه لإرساله للمراجعة والاعتماد.',
        join_deadline: twoWeeksAhead,
        published: true,
        updated_by_user_id: 'demo-act-05',
        updated_at: now,
      },
    },
    { upsert: true },
  );

  console.log(`Seeded ${demoAccounts.length} demo accounts + S03-S12 synthetic datasets.`);
} finally {
  await client.close();
}
