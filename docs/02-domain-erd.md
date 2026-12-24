# مسودة تصميم مخطط الكيانات والعلاقات المنطقي ونموذج المجال (`Logical Domain ERD`)

## 1. بطاقة الوثيقة، النطاق، وضوابط المراجعة

| البند | القيمة |
| :--- | :--- |
| **الحالة والإصدار** | الإصدار `0.1` — **مسودة تصميم منطقي قيد المراجعة** (غير معتمدة نهائياً بعد) |
| **المرجع التحليلي** | [وثيقة المتطلبات والجهات الفاعلة (`01-requirements.md`)](./01-requirements.md) — الحزمة `S01` (`FR-001` إلى `FR-046`، و`NFR-001` إلى `NFR-024`، و`POL-01` إلى `POL-12`) |
| **اللغة المرجعية** | العربية الفصحى الرسمية |
| **طبيعة الوثيقة** | مخطط كيانات وعلاقات منطقي (`Logical ERD`) وقاموس كيانات ومفاتيح ومصفوفة ربط بالمتطلبات، مع خريطة موجزة ومنفصلة للتضمين والإسناد والذرية في `MongoDB` |
| **القيود الصريحة** | **خالية تماماً من الشيفرة البرمجية ومن نصوص إنشاء المخططات (`Schema Scripts`)، وخالية من أي قواعد رسمية مختلَقة**؛ وتُفصل القواعد المحلية المعلقة (`POL-01`–`POL-12`) كمعاملات سياسات مؤرخة بانتظار تأكيد إدارة الكلية |

### 1.1 مبادئ النمذجة المنطقية المعتمدة
1. **المفاتيح والقيود:** يعتمد كل كيان مفتاحاً أساسياً بديلاً مستقلاً (`PK`)، ومفاتيح أجنبية صريحة (`FK`) لضمان السلامة المرجعية، ومفاتيح فريدة للأعمال (`UK`) لمنع الازدواجية (مثل تكرار الإحالة، أو الربط المزدوج لسجل طالب، أو تكرار الاعتراض النشط، أو ازدواجية التسجيل في المقرر).
2. **العزل الهيكلي للأدوار والبيانات:** يعكس النموذج المنطقي الفصل الصارم بين الجهات الفاعلة (`ACT-01` إلى `ACT-08`) ومبدأ فصل المهام (`NFR-005`–`NFR-007`) عبر كيانات منفصلة للردود الظاهرة والملاحظات الداخلية داخل الطلب (`FR-045`)، وقناتين منفصلتين تماماً لمراسلات المدرس مع الطالب ومراسلات المدرس مع الموظف (`FR-036`–`FR-038`) ويُشترط أن يتحقق الخادم من أدوار الأطراف ونطاقهم في كل طلب.
3. **بوابة استلام الأصول الإلزامية (`FR-008`):** يُنمذج استلام الأصول الورقية ومطابقتها ككيان مستقل يغلق مسار الاعتماد النهائي وتفعيل قيد الطالب المستجد ما لم تُوثَّق مطابقة جميع الأصول المطلوبة.
4. **تفويض الصلاحيات المقيدة بالنطاق (`FR-044` و`FR-032`):** يُدار تفويض الصلاحيات وتعيينات الكادر من لوحة الإدارة عبر منح مؤرخة ومقيدة بالنطاق وقابلة للسحب مع حفظ الأثر التاريخي، ومنع الترقية الذاتية، ومنع منح `ACT-08` أي سلطة اعتماد أكاديمي، وفصل صلاحية إدارة عضوية مجموعات العمل عن صلاحية تقييم الوظائف أو الاطلاع على درجاتها.
5. **الحياد التنظيمي وعدم اختلاق القواعد:** يلتزم النموذج بالمرجعية المثبتة فقط في `01-requirements.md` (**المادة 99**: سقف `4` مقررات محمولة في النظام الفصلي كقاعدة عامة؛ **المرسوم 167**: سقف `8` مقررات حصراً لنتائج العام `2025-2026` فقط)، بينما تبقى جميع القواعد المحلية (`POL-01`–`POL-12`) قابلة للتهيئة عبر إصدارات سياسات (`POLICY_VERSION`) دون تجميد أي افتراض تجريبي كقاعدة رسمية.

---

## 2. المخططات المنطقية للكيانات والعلاقات (`Mermaid ER Diagrams`)

قُسّم المخطط المنطقي إلى سبعة مخططات مجالية مترابطة لضمان الوضوح، ودقة التعدديات (`Cardinalities`)، وسهولة المراجعة المعمارية.

### 2.1 دورة حياة الحساب والطالب، الصلاحيات المقيدة بالنطاق، وتعيينات الكادر

```mermaid
erDiagram
    USER_ACCOUNT {
        uuid user_id PK
        string username UK
        string primary_actor_role
        string account_status
        int session_version
    }
    AUTH_SESSION {
        uuid session_id PK
        uuid user_id FK
        int issued_session_version
        string session_status
    }
    STUDENT_PROFILE {
        uuid student_id PK
        uuid user_id FK
        string university_no UK
        string national_id UK
        string lifecycle_stage
        uuid current_program_id FK
        uuid current_specialization_id FK
        boolean is_synthetic_demo
    }
    STUDENT_LIFECYCLE_EVENT {
        uuid event_id PK
        uuid student_id FK
        string from_stage
        string to_stage
        uuid approved_by_user_id FK
        datetime effective_at
    }
    LEGACY_LINK_REQUEST {
        uuid link_request_id PK
        uuid request_id FK
        uuid applicant_user_id FK
        uuid matched_student_id FK
        uuid identity_file_id FK
        string verification_status
        int failed_attempts_count
    }
    DEPARTMENT {
        uuid department_id PK
        string department_code UK
        string unit_type
    }
    STAFF_PROFILE {
        uuid staff_id PK
        uuid user_id FK
        uuid home_department_id FK
        string staff_no UK
        string staff_category
        string employment_status
    }
    PERMISSION_DEFINITION {
        uuid permission_id PK
        string permission_code UK
        string permission_category
        boolean is_academic_approval
    }
    SCOPED_PERMISSION_GRANT {
        uuid grant_id PK
        uuid user_id FK
        uuid permission_id FK
        string scope_type
        uuid scope_entity_id
        uuid granted_by_user_id FK
        uuid revoked_by_user_id FK
        string grant_status
    }
    STAFF_ASSIGNMENT {
        uuid assignment_id PK
        uuid staff_id FK
        string assignment_type
        string scope_type
        uuid scope_entity_id
        uuid assigned_by_user_id FK
        string assignment_status
    }

    USER_ACCOUNT ||--o{ AUTH_SESSION : "يملك جلسات مصادقة"
    USER_ACCOUNT ||--o| STUDENT_PROFILE : "يرتبط بملف طالب"
    USER_ACCOUNT ||--o| STAFF_PROFILE : "يرتبط بملف كادر"
    STUDENT_PROFILE ||--o{ STUDENT_LIFECYCLE_EVENT : "يسجل انتقالات حالته"
    USER_ACCOUNT ||--o{ STUDENT_LIFECYCLE_EVENT : "يعتمد انتقال الحالة"
    USER_ACCOUNT ||--o{ LEGACY_LINK_REQUEST : "يقدم طلب ربط سجل قديم"
    STUDENT_PROFILE |o--o{ LEGACY_LINK_REQUEST : "يستهدف ربطه بحساب"
    DEPARTMENT ||--o{ STAFF_PROFILE : "يتبع له إدارياً أو علمياً"
    USER_ACCOUNT ||--o{ SCOPED_PERMISSION_GRANT : "يمنح له تفويض مقيد"
    USER_ACCOUNT ||--o{ SCOPED_PERMISSION_GRANT : "يصدر أو يسحب التفويض"
    PERMISSION_DEFINITION ||--o{ SCOPED_PERMISSION_GRANT : "يعرف الصلاحية الممنوحة"
    STAFF_PROFILE ||--o{ STAFF_ASSIGNMENT : "يسند إلى نطاق عمل أو تدريس"
    USER_ACCOUNT ||--o{ STAFF_ASSIGNMENT : "يصدر قرار الإسناد"
```

### 2.2 الإحالة المركزية، طلب التسجيل، الوثائق والأصول الإلزامية، والتواصل داخل الطلب

```mermaid
erDiagram
    REFERRAL_IMPORT_BATCH {
        uuid batch_id PK
        string decision_no UK
        string academic_year
        uuid imported_by_user_id FK
        uuid approved_by_user_id FK
        string batch_status
    }
    CENTRAL_REFERRAL {
        uuid referral_id PK
        uuid batch_id FK
        string referral_no UK
        string national_id
        string academic_year
        string admission_category
        string referral_status
    }
    SERVICE_REQUEST {
        uuid request_id PK
        string request_no UK
        string request_type
        uuid requester_user_id FK
        uuid student_id FK
        string queue_scope_code
        string request_status
        boolean is_reply_open
        uuid claimed_by_user_id FK
        uuid referred_approver_id FK
    }
    ADMISSION_APPLICATION {
        uuid application_id PK
        uuid request_id FK
        uuid referral_id FK
        uuid applicant_user_id FK
        uuid created_student_id FK
        string workflow_status
        int resubmission_count
        uuid approved_by_user_id FK
    }
    ADMISSION_DOC_REQUIREMENT {
        uuid doc_req_id PK
        string admission_category
        string academic_year
        string doc_code UK
        boolean is_mandatory
        boolean requires_physical_original
    }
    APPLICATION_DOC_ITEM {
        uuid app_doc_item_id PK
        uuid application_id FK
        uuid doc_req_id FK
        string digital_status
        string rejection_reason_code
        boolean requires_original_snapshot
        string original_status
        int current_version_no
    }
    APPLICATION_DOC_UPLOAD {
        uuid upload_id PK
        uuid app_doc_item_id FK
        uuid file_id FK
        int version_no
        boolean is_current
        boolean updated_after_review
    }
    ORIGINAL_DOC_VERIFICATION {
        uuid verification_id PK
        uuid app_doc_item_id FK
        uuid received_by_user_id FK
        string verification_status
        string mismatch_reason
        string physical_receipt_ref
        datetime verified_at
    }
    PRIVATE_FILE_ASSET {
        uuid file_id PK
        uuid owner_user_id FK
        string storage_key UK
        string mime_type
        string sha256_checksum
        string scan_status
    }
    REQUEST_VISIBLE_REPLY {
        uuid reply_id PK
        uuid request_id FK
        uuid sender_user_id FK
        uuid attachment_file_id FK
        boolean requires_student_action
        datetime created_at
    }
    REQUEST_INTERNAL_NOTE {
        uuid note_id PK
        uuid request_id FK
        uuid author_user_id FK
        string author_role
        datetime created_at
    }

    REFERRAL_IMPORT_BATCH ||--o{ CENTRAL_REFERRAL : "يستوعب سجلات الإحالة"
    CENTRAL_REFERRAL ||--o| ADMISSION_APPLICATION : "ينشئ طلب تسجيل مستجد"
    SERVICE_REQUEST ||--o| ADMISSION_APPLICATION : "يغلف طلب التسجيل"
    ADMISSION_APPLICATION ||--|{ APPLICATION_DOC_ITEM : "يتضمن بنود قائمة التحقق"
    ADMISSION_DOC_REQUIREMENT ||--o{ APPLICATION_DOC_ITEM : "يحدد متطلب البند"
    APPLICATION_DOC_ITEM ||--o{ APPLICATION_DOC_UPLOAD : "يحتفظ بإصدارات الرفع"
    PRIVATE_FILE_ASSET ||--o| APPLICATION_DOC_UPLOAD : "يخزن الملف المرفوع بأمان"
    APPLICATION_DOC_ITEM ||--o{ ORIGINAL_DOC_VERIFICATION : "يوثق استلام ومطابقة الأصل"
    SERVICE_REQUEST ||--o{ REQUEST_VISIBLE_REPLY : "يحتوي الردود الظاهرة للطالب"
    PRIVATE_FILE_ASSET |o--o| REQUEST_VISIBLE_REPLY : "يرفق ملفاً داخل الرد"
    SERVICE_REQUEST ||--o{ REQUEST_INTERNAL_NOTE : "يحتوي ملاحظات المراجعة الداخلية"
```

### 2.3 الخطط الدراسية، طرح المقررات والشعب المرتبطة، الجداول الدراسية والامتحانات

```mermaid
erDiagram
    ACADEMIC_PROGRAM {
        uuid program_id PK
        string program_code UK
        string title_ar
    }
    SPECIALIZATION {
        uuid specialization_id PK
        uuid program_id FK
        string specialization_code UK
        string title_ar
    }
    CURRICULUM_PLAN {
        uuid plan_id PK
        uuid program_id FK
        string plan_code UK
        string effective_cohort_year
        string plan_status
    }
    COURSE {
        uuid course_id PK
        string course_code UK
        string title_ar
        int credit_hours
        boolean has_practical_component
    }
    CURRICULUM_COURSE {
        uuid curriculum_course_id PK
        uuid plan_id FK
        uuid course_id FK
        uuid specialization_id FK
        int academic_year_level
        int semester_no
        boolean is_mandatory
    }
    COURSE_PREREQUISITE {
        uuid prereq_id PK
        uuid course_id FK
        uuid prerequisite_course_id FK
        string relation_type
    }
    ACADEMIC_TERM {
        uuid term_id PK
        string academic_year
        int semester_no
        string term_status
    }
    COURSE_OFFERING {
        uuid offering_id PK
        uuid course_id FK
        uuid term_id FK
        string offering_status
    }
    COURSE_SECTION {
        uuid section_id PK
        uuid offering_id FK
        uuid linked_parent_section_id FK
        string section_code
        string section_type
        int max_capacity
        int enrolled_count
        string section_status
        int version_no
    }
    ROOM {
        uuid room_id PK
        string room_code UK
        string room_type
        int capacity
    }
    SECTION_SCHEDULE_SLOT {
        uuid slot_id PK
        uuid section_id FK
        uuid room_id FK
        int day_of_week
        string start_time
        string end_time
    }
    EXAM_SCHEDULE_VERSION {
        uuid exam_schedule_id PK
        uuid term_id FK
        int version_no
        string schedule_status
        uuid prepared_by_user_id FK
        uuid approved_by_user_id FK
    }
    EXAM_SESSION {
        uuid exam_session_id PK
        uuid exam_schedule_id FK
        uuid offering_id FK
        date exam_date
        string start_time
        int duration_minutes
    }
    EXAM_ROOM_ALLOCATION {
        uuid exam_room_alloc_id PK
        uuid exam_session_id FK
        uuid room_id FK
        int allocated_seats
    }

    ACADEMIC_PROGRAM ||--o{ SPECIALIZATION : "يتفرع إلى اختصاصات"
    ACADEMIC_PROGRAM ||--o{ CURRICULUM_PLAN : "يعتمد خططاً دراسية"
    CURRICULUM_PLAN ||--|{ CURRICULUM_COURSE : "يضم مقررات الخطة"
    COURSE ||--o{ CURRICULUM_COURSE : "يدرج في الخطط"
    SPECIALIZATION |o--o{ CURRICULUM_COURSE : "يخصص مقررات الاختصاص"
    COURSE ||--o{ COURSE_PREREQUISITE : "يشترط مقررات سابقة"
    COURSE ||--o{ COURSE_PREREQUISITE : "يعد متطلباً سابقاً لـ"
    COURSE ||--o{ COURSE_OFFERING : "يطرح في فصل"
    ACADEMIC_TERM ||--o{ COURSE_OFFERING : "يشمل المقررات المطروحة"
    COURSE_OFFERING ||--|{ COURSE_SECTION : "ينقسم إلى شعب"
    COURSE_SECTION |o--o{ COURSE_SECTION : "يربط شعبة عملي بشعبة نظري"
    COURSE_SECTION ||--|{ SECTION_SCHEDULE_SLOT : "يحدد أوقات وقاعات الشعبة"
    ROOM ||--o{ SECTION_SCHEDULE_SLOT : "تستضيف الجلسات الأسبوعية"
    ACADEMIC_TERM ||--o{ EXAM_SCHEDULE_VERSION : "يصدر جداول امتحانات"
    EXAM_SCHEDULE_VERSION ||--|{ EXAM_SESSION : "يتضمن جلسات امتحانية"
    COURSE_OFFERING ||--o{ EXAM_SESSION : "يجرى له امتحان"
    EXAM_SESSION ||--|{ EXAM_ROOM_ALLOCATION : "يوزع على قاعات"
    ROOM ||--o{ EXAM_ROOM_ALLOCATION : "تخصص للامتحان"
```

### 2.4 التسجيل، تبديل المقاعد الذري، الاستثناءات، المحاولات، النتائج والاعتراضات

```mermaid
erDiagram
    STUDENT_PROFILE {
        uuid student_id PK
        string university_no UK
    }
    COURSE_OFFERING {
        uuid offering_id PK
        uuid course_id FK
        uuid term_id FK
    }
    COURSE_SECTION {
        uuid section_id PK
        uuid offering_id FK
        string section_type
        int max_capacity
        int enrolled_count
    }
    ENROLLMENT {
        uuid enrollment_id PK
        uuid student_id FK
        uuid offering_id FK
        string enrollment_status
        boolean is_exception_granted
        datetime enrolled_at
    }
    ENROLLMENT_SECTION {
        uuid enrollment_section_id PK
        uuid enrollment_id FK
        uuid section_id FK
        string section_role
        string seat_status
    }
    SEAT_SWAP_TRANSACTION {
        uuid swap_tx_id PK
        string idempotency_key UK
        uuid student_id FK
        uuid enrollment_id FK
        uuid from_section_id FK
        uuid to_section_id FK
        string operation_type
        string tx_status
    }
    SERVICE_REQUEST {
        uuid request_id PK
        string request_no UK
        string request_type
        string request_status
    }
    ENROLLMENT_EXCEPTION_REQUEST {
        uuid exception_id PK
        uuid request_id FK
        uuid student_id FK
        uuid offering_id FK
        uuid target_section_id FK
        uuid approved_by_user_id FK
        string decision_status
    }
    COURSE_ATTEMPT {
        uuid attempt_id PK
        uuid student_id FK
        uuid course_id FK
        uuid offering_id FK
        uuid enrollment_id FK
        int attempt_no
        boolean is_carry_course
        string attempt_status
    }
    STUDENT_EXAM_SEAT {
        uuid exam_seat_id PK
        uuid exam_room_alloc_id FK
        uuid attempt_id FK
        string seat_label
    }
    GRADE_RECORD {
        uuid grade_record_id PK
        uuid attempt_id FK
        int result_version_no
        decimal coursework_score
        decimal exam_score
        decimal total_score
        string pass_fail_status
        string publication_status
        uuid approved_by_user_id FK
    }
    GRADE_REVISION {
        uuid revision_id PK
        uuid grade_record_id FK
        uuid appeal_id FK
        decimal previous_total_score
        decimal new_total_score
        uuid approved_by_user_id FK
        datetime revised_at
    }
    GRADE_APPEAL {
        uuid appeal_id PK
        uuid request_id FK
        uuid grade_record_id FK
        uuid student_id FK
        string appeal_reason_type
        string final_decision
        uuid approved_by_user_id FK
    }

    STUDENT_PROFILE ||--o{ ENROLLMENT : "يسجل في مقررات"
    COURSE_OFFERING ||--o{ ENROLLMENT : "يستقبل تسجيلات"
    ENROLLMENT ||--|{ ENROLLMENT_SECTION : "يحجز مقاعد الشعب المرتبطة"
    COURSE_SECTION ||--o{ ENROLLMENT_SECTION : "يخصص مقعداً للطالب"
    ENROLLMENT ||--o{ SEAT_SWAP_TRANSACTION : "يوثق حركات الحجز والتبديل"
    SERVICE_REQUEST ||--o| ENROLLMENT_EXCEPTION_REQUEST : "يغلف طلب الاستثناء"
    STUDENT_PROFILE ||--o{ ENROLLMENT_EXCEPTION_REQUEST : "يقدم استثناء تسجيل"
    STUDENT_PROFILE ||--o{ COURSE_ATTEMPT : "يخوض محاولات مقرر"
    COURSE_OFFERING ||--o{ COURSE_ATTEMPT : "يرتبط بدورة المقرر"
    ENROLLMENT |o--o{ COURSE_ATTEMPT : "ينتج محاولة أكاديمية"
    COURSE_ATTEMPT ||--o{ STUDENT_EXAM_SEAT : "يخصص له مقعد امتحاني"
    COURSE_ATTEMPT ||--o{ GRADE_RECORD : "يصدر له سجلات نتائج"
    SERVICE_REQUEST ||--o| GRADE_APPEAL : "يغلف طلب الاعتراض"
    GRADE_RECORD ||--o{ GRADE_APPEAL : "يقدم عليه اعتراض"
    GRADE_RECORD ||--o{ GRADE_REVISION : "يوثق تعديلات النتيجة"
    GRADE_APPEAL |o--o| GRADE_REVISION : "يؤدي إلى تعديل معتمد"
```

### 2.5 قرارات الترفع والاختصاص ذات الإصدارات المرجعية، وطلبات الوثائق الرسمية

```mermaid
erDiagram
    POLICY_VERSION {
        uuid policy_version_id PK
        string policy_code
        int version_no
        string effective_academic_year
        string legal_reference
        int max_carry_courses
        boolean is_experimental_demo
        uuid approved_by_user_id FK
    }
    PROGRESSION_RUN {
        uuid progression_run_id PK
        uuid policy_version_id FK
        string academic_year
        int run_version_no
        string run_status
        uuid executed_by_user_id FK
        uuid approved_by_user_id FK
    }
    PROGRESSION_DECISION {
        uuid progression_decision_id PK
        uuid progression_run_id FK
        uuid student_id FK
        uuid policy_version_id FK
        uuid supersedes_decision_id FK
        int decision_version_no
        string decision_status
        int allowed_carry_limit
        int actual_carry_count
        boolean is_current
    }
    PROGRESSION_CARRIED_COURSE {
        uuid carried_id PK
        uuid progression_decision_id FK
        uuid course_id FK
        uuid source_attempt_id FK
    }
    SPECIALIZATION_ROUND {
        uuid round_id PK
        string academic_year
        uuid eligibility_policy_id FK
        uuid ranking_policy_id FK
        string round_status
    }
    SPECIALIZATION_CAPACITY {
        uuid capacity_id PK
        uuid round_id FK
        uuid specialization_id FK
        int seat_capacity
    }
    SPECIALIZATION_PREFERENCE_CARD {
        uuid card_id PK
        uuid round_id FK
        uuid student_id FK
        string confirmation_receipt_no UK
        string card_status
        datetime submitted_at
    }
    SPECIALIZATION_PREFERENCE_ITEM {
        uuid pref_item_id PK
        uuid card_id FK
        uuid specialization_id FK
        int rank_order
    }
    SPECIALIZATION_ALLOCATION_RUN {
        uuid alloc_run_id PK
        uuid round_id FK
        int run_version_no
        string run_status
        uuid approved_by_user_id FK
    }
    SPECIALIZATION_DECISION {
        uuid spec_decision_id PK
        uuid alloc_run_id FK
        uuid student_id FK
        uuid allocated_specialization_id FK
        uuid supersedes_decision_id FK
        int decision_version_no
        int matched_rank
        boolean tie_break_applied
        boolean is_current
    }
    OFFICIAL_DOC_CATALOG {
        uuid doc_catalog_id PK
        string doc_code UK
        string title_ar
        string eligible_roles_scope
        boolean requires_approver_signoff
        string delivery_modes_allowed
    }
    SERVICE_REQUEST {
        uuid request_id PK
        string request_no UK
        string request_type
        string request_status
    }
    DOCUMENT_REQUEST {
        uuid doc_request_id PK
        uuid request_id FK
        uuid doc_catalog_id FK
        uuid supporting_file_id FK
        uuid issued_file_id FK
        string requested_delivery_mode
        string fulfillment_status
        boolean is_demo_watermarked
        uuid approved_by_user_id FK
        uuid paper_handover_by_user_id FK
    }

    POLICY_VERSION ||--o{ PROGRESSION_RUN : "يحكم دورة الترفع"
    PROGRESSION_RUN ||--|{ PROGRESSION_DECISION : "يولد قرارات الترفع"
    POLICY_VERSION ||--o{ PROGRESSION_DECISION : "يوثق المرجع النظامي المطبق"
    PROGRESSION_DECISION |o--o| PROGRESSION_DECISION : "يستبدل قراراً سابقاً بعد اعتراض"
    PROGRESSION_DECISION ||--o{ PROGRESSION_CARRIED_COURSE : "يحدد المقررات المحمولة"
    POLICY_VERSION ||--o{ SPECIALIZATION_ROUND : "يضبط الأهلية والفرز"
    SPECIALIZATION_ROUND ||--|{ SPECIALIZATION_CAPACITY : "يحدد سعة كل اختصاص"
    SPECIALIZATION_ROUND ||--o{ SPECIALIZATION_PREFERENCE_CARD : "يستقبل بطاقات الرغبات"
    SPECIALIZATION_PREFERENCE_CARD ||--|{ SPECIALIZATION_PREFERENCE_ITEM : "يرتب الرغبات بالأولوية"
    SPECIALIZATION_ROUND ||--o{ SPECIALIZATION_ALLOCATION_RUN : "ينفذ جولات الفرز"
    SPECIALIZATION_ALLOCATION_RUN ||--|{ SPECIALIZATION_DECISION : "يصدر قرارات التخصيص"
    SPECIALIZATION_DECISION |o--o| SPECIALIZATION_DECISION : "يستبدل قرار تخصيص سابق"
    OFFICIAL_DOC_CATALOG ||--o{ DOCUMENT_REQUEST : "يعرف نوع الوثيقة المطلوبة"
    SERVICE_REQUEST ||--o| DOCUMENT_REQUEST : "يغلف طلب الوثيقة الرسمية"
```

### 2.6 مجموعات العمل، موافقات الانضمام المقيدة بالنطاق، والوظائف والتسليمات

```mermaid
erDiagram
    COURSE_OFFERING {
        uuid offering_id PK
        uuid course_id FK
        uuid term_id FK
    }
    COURSE_SECTION {
        uuid section_id PK
        uuid offering_id FK
        string section_code
    }
    ENROLLMENT {
        uuid enrollment_id PK
        uuid student_id FK
        uuid offering_id FK
        string enrollment_status
    }
    SCOPED_PERMISSION_GRANT {
        uuid grant_id PK
        uuid user_id FK
        string scope_type
        uuid scope_entity_id
        string grant_status
    }
    COURSE_GROUP {
        uuid group_id PK
        uuid offering_id FK
        uuid section_id FK
        uuid created_by_teacher_id FK
        string group_name
        int max_members
        string group_status
    }
    GROUP_JOIN_REQUEST {
        uuid join_request_id PK
        uuid group_id FK
        uuid enrollment_id FK
        string join_status
        uuid decided_by_user_id FK
        uuid decided_via_grant_id FK
        datetime decided_at
    }
    GROUP_MEMBERSHIP {
        uuid membership_id PK
        uuid group_id FK
        uuid enrollment_id FK
        string member_role
        string added_mode
        uuid assigned_by_user_id FK
        uuid assigned_via_grant_id FK
        string membership_status
    }
    ASSIGNMENT {
        uuid assignment_id PK
        uuid offering_id FK
        uuid section_id FK
        uuid created_by_teacher_id FK
        uuid reference_file_id FK
        string submission_scope
        decimal max_score
        datetime due_at
        boolean allow_late_submission
    }
    ASSIGNMENT_SUBMISSION {
        uuid submission_id PK
        uuid assignment_id FK
        uuid student_id FK
        uuid group_id FK
        uuid submitted_by_user_id FK
        uuid submission_file_id FK
        int version_no
        boolean is_latest_effective
        datetime submitted_at
    }
    ASSIGNMENT_EVALUATION {
        uuid evaluation_id PK
        uuid submission_id FK
        uuid graded_by_teacher_id FK
        uuid annotated_file_id FK
        decimal score
        datetime published_at
    }
    PRIVATE_FILE_ASSET {
        uuid file_id PK
        string storage_key UK
    }

    COURSE_OFFERING ||--o{ COURSE_GROUP : "يضم مجموعات عمل"
    COURSE_SECTION |o--o{ COURSE_GROUP : "يقيد المجموعة بشعبة"
    COURSE_GROUP ||--o{ GROUP_JOIN_REQUEST : "يستقبل طلبات انضمام"
    ENROLLMENT ||--o{ GROUP_JOIN_REQUEST : "يثبت تسجيل الطالب في الشعبة"
    SCOPED_PERMISSION_GRANT |o--o{ GROUP_JOIN_REQUEST : "يفوض الموظف أو المسؤول بالبت"
    COURSE_GROUP ||--o{ GROUP_MEMBERSHIP : "يحتوي أعضاء المجموعة"
    ENROLLMENT ||--o{ GROUP_MEMBERSHIP : "يربط العضوية بتسجيل فعال"
    SCOPED_PERMISSION_GRANT |o--o{ GROUP_MEMBERSHIP : "يوثق تفويض التعيين الإداري"
    COURSE_OFFERING ||--o{ ASSIGNMENT : "يطرح وظائف وتكليفات"
    COURSE_SECTION |o--o{ ASSIGNMENT : "يخصص تكليفاً لشعبة"
    ASSIGNMENT ||--o{ ASSIGNMENT_SUBMISSION : "يستقبل تسليمات"
    COURSE_GROUP |o--o{ ASSIGNMENT_SUBMISSION : "يسلم نيابة عن المجموعة"
    ASSIGNMENT_SUBMISSION ||--o| ASSIGNMENT_EVALUATION : "يقيم من المدرس حصراً"
    PRIVATE_FILE_ASSET |o--o| ASSIGNMENT : "يرفق ملف تعليمات مرجعي"
    PRIVATE_FILE_ASSET ||--o| ASSIGNMENT_SUBMISSION : "يخزن ملف الحل المسلم"
    PRIVATE_FILE_ASSET |o--o| ASSIGNMENT_EVALUATION : "يرفق ملف التصحيح"
```

### 2.7 المراسلات المنفصلة، الإعلانات والتعاميم، الإشعارات، وسجل التدقيق

```mermaid
erDiagram
    USER_ACCOUNT {
        uuid user_id PK
        string primary_actor_role
    }
    DEPARTMENT {
        uuid department_id PK
        string department_code UK
    }
    COURSE_OFFERING {
        uuid offering_id PK
        uuid course_id FK
    }
    SERVICE_REQUEST {
        uuid request_id PK
        string request_no UK
    }
    PRIVATE_FILE_ASSET {
        uuid file_id PK
        string storage_key UK
    }
    TEACHER_STUDENT_THREAD {
        uuid ts_thread_id PK
        uuid teacher_user_id FK
        uuid student_user_id FK
        uuid offering_id FK
        uuid assignment_id FK
        string thread_status
    }
    TEACHER_STUDENT_MESSAGE {
        uuid ts_message_id PK
        uuid ts_thread_id FK
        uuid sender_user_id FK
        uuid attachment_file_id FK
        datetime sent_at
    }
    TEACHER_EMPLOYEE_THREAD {
        uuid te_thread_id PK
        uuid teacher_user_id FK
        uuid target_department_id FK
        uuid assigned_employee_id FK
        uuid offering_id FK
        uuid related_request_id FK
        string topic_category
        string thread_status
    }
    TEACHER_EMPLOYEE_MESSAGE {
        uuid te_message_id PK
        uuid te_thread_id FK
        uuid sender_user_id FK
        uuid attachment_file_id FK
        datetime sent_at
    }
    COURSE_ANNOUNCEMENT {
        uuid course_ann_id PK
        uuid offering_id FK
        uuid section_id FK
        uuid author_teacher_id FK
        uuid attachment_file_id FK
        boolean is_pinned
        datetime published_at
    }
    OFFICIAL_ANNOUNCEMENT {
        uuid official_ann_id PK
        uuid drafted_by_user_id FK
        uuid approved_by_user_id FK
        string priority_level
        string announcement_status
        datetime publish_at
        datetime expires_at
    }
    ANNOUNCEMENT_AUDIENCE_TARGET {
        uuid target_id PK
        uuid official_ann_id FK
        string target_role_code
        uuid target_department_id FK
        uuid target_specialization_id FK
        int target_year_level
    }
    NOTIFICATION {
        uuid notification_id PK
        uuid recipient_user_id FK
        string event_type
        string target_entity_type
        uuid target_entity_id
        boolean is_read
        datetime created_at
    }
    AUDIT_LOG {
        uuid audit_id PK
        datetime occurred_at_utc
        uuid actor_user_id FK
        string actor_role_code
        string action_code
        string entity_type
        uuid entity_id
        string outcome
        boolean is_synthetic_demo
    }

    USER_ACCOUNT ||--o{ TEACHER_STUDENT_THREAD : "يشارك كمدرس ACT-05"
    USER_ACCOUNT ||--o{ TEACHER_STUDENT_THREAD : "يشارك كطالب حالي ACT-03"
    COURSE_OFFERING ||--o{ TEACHER_STUDENT_THREAD : "يقيد المراسلة بسياق المقرر"
    TEACHER_STUDENT_THREAD ||--|{ TEACHER_STUDENT_MESSAGE : "يضم رسائل غير قابلة للتعديل"
    PRIVATE_FILE_ASSET |o--o| TEACHER_STUDENT_MESSAGE : "يرفق ملفاً مضبوطاً"
    USER_ACCOUNT ||--o{ TEACHER_EMPLOYEE_THREAD : "ينشئ كمدرس ACT-05"
    USER_ACCOUNT |o--o{ TEACHER_EMPLOYEE_THREAD : "يتابع كموظف ACT-06"
    DEPARTMENT ||--o{ TEACHER_EMPLOYEE_THREAD : "يوجه للوحدة المختصة"
    SERVICE_REQUEST |o--o{ TEACHER_EMPLOYEE_THREAD : "يربط بمعاملة عند اللزوم"
    TEACHER_EMPLOYEE_THREAD ||--|{ TEACHER_EMPLOYEE_MESSAGE : "يضم رسائل إدارية معزولة"
    PRIVATE_FILE_ASSET |o--o| TEACHER_EMPLOYEE_MESSAGE : "يرفق ملفاً إدارياً"
    COURSE_OFFERING ||--o{ COURSE_ANNOUNCEMENT : "ينشر إعلانات المقرر"
    USER_ACCOUNT ||--o{ OFFICIAL_ANNOUNCEMENT : "يصيغ أو يعتمد التعميم"
    OFFICIAL_ANNOUNCEMENT ||--|{ ANNOUNCEMENT_AUDIENCE_TARGET : "يحدد الجمهور المستهدف"
    USER_ACCOUNT ||--o{ NOTIFICATION : "يستقبل إشعارات الأحداث"
    USER_ACCOUNT |o--o{ AUDIT_LOG : "يوثق أثر أفعاله بصيغة إضافة فقط"
```

---

## 3. قاموس الكيانات والمفاتيح والقيود المنطقية (`Key & Entity Dictionary`)

### 3.1 الحسابات، دورة حياة الطالب، الصلاحيات المقيدة بالنطاق، وتعيينات الكادر

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `USER_ACCOUNT` | `PK`: `user_id`<br>`UK`: `username` / `email` | `primary_actor_role` (`ACT-02`–`ACT-08`)، تجزئة كلمة المرور، `account_status`، `session_version` (يُرفع فوراً عند تغيير الدور أو تعليق الحساب لإبطال الجلسات). | `FR-002`, `FR-008`, `FR-011`, `NFR-008` |
| `AUTH_SESSION` | `PK`: `session_id`<br>`FK`: `user_id` | يتتبع الجلسات ورموز التجديد النشطة، ويُبطل تلقائياً عند عدم تطابق `issued_session_version` أو عند فك الربط (`FR-010`). | `FR-010`, `NFR-008` |
| `STUDENT_PROFILE` | `PK`: `student_id`<br>`FK`: `user_id` (قابل للفراغ قبل الربط), `current_program_id`, `current_specialization_id`<br>`UK`: `university_no` (جزئي عند التخصيص), `national_id`, `user_id` (جزئي عند الربط) | `lifecycle_stage` (`NEW_APPLICANT`/`ACTIVE_STUDENT`/`GRADUATED`/`SUSPENDED`)، `admission_year`، `academic_year_level`، `is_synthetic_demo`. يمنع `UK(user_id)` ربط سجل طالب واحد بأكثر من حساب (`FR-009`). | `FR-002`, `FR-008`–`FR-011`, `FR-028`, `NFR-022` |
| `STUDENT_LIFECYCLE_EVENT` | `PK`: `event_id`<br>`FK`: `student_id`, `approved_by_user_id` | يوثق الانتقالات الرسمية (`ACT-02 -> ACT-03` بعد `FR-008`، و`ACT-03 -> ACT-04` بعد `FR-011`) مع مرجع القرار وتاريخ السريان. | `FR-008`, `FR-011`, `NFR-017` |
| `LEGACY_LINK_REQUEST` | `PK`: `link_request_id`<br>`FK`: `request_id` (`UK`), `applicant_user_id`, `matched_student_id`, `identity_file_id` | يتحقق من مطابقة حقول متعددة (`POL-08`)، ويحجب عرض بيانات السجل القديم قبل الاعتماد (`FR-010`)، ويسجل عداد المحاولات الفاشلة وحالة التعارض في حال كان السجل مربوطاً مسبقاً. | `FR-009`, `FR-010`, `POL-08` |
| `DEPARTMENT` | `PK`: `department_id`<br>`UK`: `department_code` | يمثل الكلية أو القسم العلمي أو الوحدة الإدارية (شؤون الطلاب، الامتحانات، الوثائق، القبول) لاستخدامها كنطاقات إسناد وصلاحيات. | `FR-037`, `FR-041`, `FR-044` |
| `STAFF_PROFILE` | `PK`: `staff_id`<br>`FK`: `user_id` (`UK`), `home_department_id`<br>`UK`: `staff_no` | يصنف الكادر (`ACT-05` مدرس، `ACT-06` موظف مراجع، `ACT-07` معتمد، `ACT-08` مسؤول حوكمة) ويربطه بوحدته الأساسية. | `FR-044`, `NFR-005`, `NFR-007` |
| `PERMISSION_DEFINITION` | `PK`: `permission_id`<br>`UK`: `permission_code` | كتالوج الصلاحيات والمسؤوليات المعروضة في لوحة الإدارة (بما فيها `MANAGE_GROUP_MEMBERSHIP` صراحةً). وسم `is_academic_approval` يمنع إسناد أي صلاحية اعتماد أكاديمي إلى `ACT-08`. | `FR-032`, `FR-044`, `NFR-007` |
| `SCOPED_PERMISSION_GRANT` | `PK`: `grant_id`<br>`FK`: `user_id`, `permission_id`, `granted_by_user_id`, `revoked_by_user_id` | يربط المستخدم بصلاحية ونطاق محدد (`scope_type`: كلية/قسم/فصل/مقرر/شعبة/طابور طلبات + `scope_entity_id`) وفترة سريان. **قيود إلزامية:** منع الترقية الذاتية (`user_id != granted_by_user_id`)، حظر منح صلاحيات `is_academic_approval` لـ `ACT-08`، والاحتفاظ بالسجل بعد السحب (`REVOKED`) لحفظ الأثر التاريخي. | `FR-032`, `FR-044`, `NFR-005`, `NFR-007` |
| `STAFF_ASSIGNMENT` | `PK`: `assignment_id`<br>`FK`: `staff_id`, `assigned_by_user_id` | يسند المدرس إلى مقرر/شعبة (`TEACHING_ASSIGNMENT`) أو يسند الموظف إلى طابور/وحدة (`QUEUE_ASSIGNMENT`) ضمن فترة سريان محددة، مع التحقق من عدم تعارض الجدول التدريسي (`FR-019`). | `FR-017`, `FR-019`, `FR-032`, `FR-041`, `FR-044` |

### 3.2 الإحالة المركزية، طلب التسجيل، الوثائق والأصول الإلزامية، والتواصل داخل الطلب

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `REFERRAL_IMPORT_BATCH` | `PK`: `batch_id`<br>`FK`: `imported_by_user_id`, `approved_by_user_id`<br>`UK`: `(decision_no, academic_year)` | يوثق استيعاب دفعات القبول المركزي محلياً دون `API` خارجي (`ACT-01` كمصدر)، مع عدادات المقبول والمرفوض وبصمة الملف المصدر. | `FR-001`, `NFR-023` |
| `CENTRAL_REFERRAL` | `PK`: `referral_id`<br>`FK`: `batch_id`<br>`UK`: `(referral_no, academic_year)`, `(national_id, academic_year)` | سجل الإحالة الفردي بحالة `ELIGIBLE`/`CLAIMED`/`ENROLLED`/`CANCELLED` وفئة القبول؛ يمنع التكرار لنفس العام الدراسي. | `FR-001`, `FR-002` |
| `SERVICE_REQUEST` | `PK`: `request_id`<br>`FK`: `requester_user_id`, `student_id`, `claimed_by_user_id`, `referred_approver_id`<br>`UK`: `request_no` | الغلاف الموحد لجميع الطلبات المدارة عبر الطوابير (`ADMISSION`, `LEGACY_LINK`, `ENROLLMENT_EXCEPTION`, `GRADE_APPEAL`, `SPECIALIZATION_APPEAL`, `DOCUMENT_REQUEST`). يدير حجز المراجعة (`Claim/Lock`)، والنطاق الإداري للطابور، ومؤشرات التأخير (`SLA`)، وحالة فتح الردود (`is_reply_open`). | `FR-005`, `FR-041`, `FR-045` |
| `ADMISSION_APPLICATION` | `PK`: `application_id`<br>`FK`: `request_id` (`UK`), `referral_id` (`UK` للطلب النشط), `applicant_user_id`, `created_student_id`, `approved_by_user_id` | يتتبع دورة حياة تسجيل المستجد: `DRAFT -> SUBMITTED -> UNDER_DIGITAL_REVIEW -> RETURNED_FOR_CORRECTION -> AWAITING_ORIGINALS -> ORIGINALS_VERIFIED_PENDING_APPROVAL -> APPROVED/REJECTED`. **بوابة إلزامية (`FR-008`):** يُرفض الانتقال إلى `APPROVED` قبل ثبوت مطابقة جميع الأصول المطلوبة في `ORIGINAL_DOC_VERIFICATION`. | `FR-002`–`FR-008` |
| `ADMISSION_DOC_REQUIREMENT` | `PK`: `doc_req_id`<br>`UK`: `(admission_category, academic_year, doc_code)` | يحدد قائمة التحقق الديناميكية لكل فئة قبول (`POL-07`)، والإلزامية، وشرط تسليم الأصل الورقي (`requires_physical_original`)، والصيغ والأحجام المسموحة. | `FR-003`, `FR-008`, `POL-07` |
| `APPLICATION_DOC_ITEM` | `PK`: `app_doc_item_id`<br>`FK`: `application_id`, `doc_req_id`<br>`UK`: `(application_id, doc_req_id)` | يمثل كل بند وثيقة على حدة داخل طلب التسجيل: `digital_status` (`NOT_UPLOADED`/`UPLOADED`/`ACCEPTED`/`REJECTED_MISSING`)، وسبب الرفض الإلزامي عند الإرجاع (`FR-006`)، و`original_status` (`NOT_REQUIRED`/`PENDING_DELIVERY`/`RECEIVED_MISMATCHED`/`RECEIVED_VERIFIED`). تبقى البنود المقبولة محمية عند إعادة الرفع (`FR-007`). | `FR-003`–`FR-008` |
| `APPLICATION_DOC_UPLOAD` | `PK`: `upload_id`<br>`FK`: `app_doc_item_id`, `file_id` (`UK`)<br>`UK`: `(app_doc_item_id, version_no)` | يحفظ إصدارات الملفات المرفوعة لكل بند على حدة مع إبقاء الإصدارات السابقة كأرشيف تدقيقي وتمييز `updated_after_review` بعد الإرجاع. | `FR-004`, `FR-007` |
| `ORIGINAL_DOC_VERIFICATION` | `PK`: `verification_id`<br>`FK`: `app_doc_item_id`, `received_by_user_id` | يوثق استلام الأصل الورقي في الكلية والتحقق من مطابقته في المرحلة النهائية فقط (`FR-008`): `VERIFIED_MATCH` أو `MISSING` أو `MISMATCHED` مع سبب محدد ومرجع وصل الاستلام وهوية الموظف وتوقيت التحقق. | `FR-008`, `POL-07` |
| `PRIVATE_FILE_ASSET` | `PK`: `file_id`<br>`FK`: `owner_user_id`<br>`UK`: `storage_key` | سجل وصفي موحد لكل ملف خاص في التخزين المعزول (وثائق قبول، إثباتات ربط، مرفقات ردود ومراسلات، تسليمات وظائف، وثائق مصدرة) دون أي رابط عام، مع `mime_type`، وبصمة `Magic Bytes`، و`sha256_checksum`، وحالة الفحص، وسياسة الاحتفاظ (`POL-12`). | `FR-004`, `NFR-009`–`NFR-012`, `POL-12` |
| `REQUEST_VISIBLE_REPLY` | `PK`: `reply_id`<br>`FK`: `request_id`, `sender_user_id`, `attachment_file_id` | سجل التواصل الظاهر لصاحب الطلب (`ACT-02`/`ACT-03`/`ACT-04`) والموظف/المعتمد ضمن نطاق الطلب فقط (`FR-045`): النواقص، تعليمات الأصول، ردود الطالب ومرفقاته. يُمنع الإرسال خارج نطاق الطلب أو عندما تكون `SERVICE_REQUEST.is_reply_open = false`. | `FR-006`, `FR-008`, `FR-045` |
| `REQUEST_INTERNAL_NOTE` | `PK`: `note_id`<br>`FK`: `request_id`, `author_user_id` | ملاحظات المراجعة والتدقيق الداخلية المحصورة بالموظف (`ACT-06`) والمعتمد (`ACT-07`) ضمن النطاق؛ **معزولة بنيوياً عن صاحب الطلب ولا تُعرض لأي دور طلابي مطلقاً**. | `FR-005`, `FR-045`, `NFR-006` |

### 3.3 الخطط الدراسية، طرح المقررات والشعب المرتبطة، الجداول والامتحانات

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `ACADEMIC_PROGRAM` و`SPECIALIZATION` | `PK`: `program_id`, `specialization_id`<br>`FK`: `program_id`<br>`UK`: `program_code`, `specialization_code` | تعرف البرامج الأكاديمية واختصاصات السنة الثالثة المتفرعة عنها. | `FR-012`, `FR-026`–`FR-028` |
| `CURRICULUM_PLAN` و`CURRICULUM_COURSE` | `PK`: `plan_id`, `curriculum_course_id`<br>`FK`: `program_id`, `plan_id`, `course_id`, `specialization_id`<br>`UK`: `plan_code`, `(plan_id, course_id)` | تحدد خطط الدفعات وتوزيع المقررات على السنوات والفصول والاختصاصات والإلزامية. | `FR-012`, `FR-013` |
| `COURSE` و`COURSE_PREREQUISITE` | `PK`: `course_id`, `prereq_id`<br>`FK`: `course_id`, `prerequisite_course_id`<br>`UK`: `course_code`, `(course_id, prerequisite_course_id)` | كتالوج المقررات وساعاتها ومكونها العملي، مع علاقة المتطلبات السابقة (`PREREQUISITE`) أو المتزامنة (`COREQUISITE` وفق `POL-03`) ومنع الاعتماد الذاتي (`course_id != prerequisite_course_id`). | `FR-012`, `FR-013`, `POL-03` |
| `ACADEMIC_TERM` و`COURSE_OFFERING` | `PK`: `term_id`, `offering_id`<br>`FK`: `course_id`, `term_id`<br>`UK`: `(academic_year, semester_no)`, `(course_id, term_id)` | يدير الفصول الدراسية ونوافذ التسجيل والسحب والإضافة والاعتراض (`POL-04`، `POL-09`)، وطرح المقررات في كل فصل. | `FR-012`–`FR-015`, `FR-022`, `POL-04` |
| `COURSE_SECTION` | `PK`: `section_id`<br>`FK`: `offering_id`, `linked_parent_section_id`<br>`UK`: `(offering_id, section_code)` | يمثل شعبة نظري أو عملي/حلقة بحث، مع دعم **الشعب المرتبطة** (`linked_parent_section_id` يربط شعبة العملي بشعبة النظري الأب). يحفظ `max_capacity` و`enrolled_count` (`0 <= enrolled_count <= max_capacity`) و`version_no` لحماية المقعد الأخير (`NFR-013`). | `FR-012`, `FR-014`, `FR-015`, `NFR-013` |
| `ROOM` و`SECTION_SCHEDULE_SLOT` | `PK`: `room_id`, `slot_id`<br>`FK`: `section_id`, `room_id`<br>`UK`: `room_code` | يحدد الجلسات الأسبوعية للشعب والقاعات، مع قيد منطقي يمنع تداخل فترتين في نفس القاعة أو لنفس المدرس المسند (`FR-019`). | `FR-017`, `FR-019` |
| `EXAM_SCHEDULE_VERSION` و`EXAM_SESSION` و`EXAM_ROOM_ALLOCATION` و`STUDENT_EXAM_SEAT` | `PK`: `exam_schedule_id`, `exam_session_id`, `exam_room_alloc_id`, `exam_seat_id`<br>`FK`: `term_id`, `offering_id`, `room_id`, `attempt_id`<br>`UK`: `(term_id, version_no)`, `(exam_session_id, room_id)`, `(exam_session_id, attempt_id)` | يدير إصدارات جداول الامتحانات؛ لا يُعرض أي إصدار للطلاب والمدرسين قبل اعتماد `ACT-07` (`FR-018`)، ويكشف تعارض القاعات والسنوات قبل النشر (`FR-019`)، ويُشعر الطلاب المتأثرين فقط عند تحديث إصدار منشور. | `FR-018`, `FR-019` |

### 3.4 التسجيل، تبديل المقاعد، الاستثناءات، المحاولات، النتائج والاعتراضات

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `ENROLLMENT` و`ENROLLMENT_SECTION` | `PK`: `enrollment_id`, `enrollment_section_id`<br>`FK`: `student_id`, `offering_id`, `enrollment_id`, `section_id`<br>`UK`: `(student_id, offering_id)` للنشط، `(enrollment_id, section_id)` | يثبت تسجيل الطالب الحالي (`ACT-03`) في المقرر المطروح وحجز مقعده في الشعبة الأساسية والشعبة المرتبطة (نظري + عملي) بعد التحقق الخادمي من الأهلية والتعارض (`FR-013`). | `FR-012`–`FR-015`, `FR-017` |
| `SEAT_SWAP_TRANSACTION` | `PK`: `swap_tx_id`<br>`FK`: `student_id`, `enrollment_id`, `from_section_id`, `to_section_id`<br>`UK`: `idempotency_key` | يسجل عمليات الحجز والسحب والتبديل الذري (`ENROLL`/`DROP`/`SWAP`)؛ يضمن مفتاح `idempotency_key` عدم التكرار (`NFR-015`) وتثبت الحالة الذرية عدم فقدان المقعد القديم عند فشل حجز الشعبة الهدف (`NFR-014`). | `FR-014`, `FR-015`, `NFR-013`–`NFR-016` |
| `ENROLLMENT_EXCEPTION_REQUEST` | `PK`: `exception_id`<br>`FK`: `request_id` (`UK`), `student_id`, `offering_id`, `target_section_id`, `approved_by_user_id` | يوثق طلبات الاستثناء الأكاديمي (تسجيل متأخر، حالة تخرج، إلخ) مع توصية `ACT-06` واعتماد `ACT-07` الحصري وسبب مكتوب. | `FR-016`, `NFR-007` |
| `COURSE_ATTEMPT` | `PK`: `attempt_id`<br>`FK`: `student_id`, `course_id`, `offering_id`, `enrollment_id`<br>`UK`: `(student_id, offering_id, attempt_no)` | يفصل المحاولة الأكاديمية عن مجرد التسجيل، ويدعم تمييز المقررات المحمولة (`is_carry_course`) والمحاولات المتكررة عبر الفصول والدورات الامتحانية. | `FR-020`, `FR-021`, `FR-024` |
| `GRADE_RECORD` و`GRADE_REVISION` | `PK`: `grade_record_id`, `revision_id`<br>`FK`: `attempt_id`, `approved_by_user_id`, `grade_record_id`, `appeal_id`<br>`UK`: `(attempt_id, result_version_no)` | يخزن درجات المكونات (أعمال، عملي، نظري، مجموع ضمن الحدود العظمى والدنيا). لا تُعرض للطلاب قبل `APPROVED_PUBLISHED` باعتماد `ACT-07`، وتُقفل بعد النشر؛ ولا يُعدل أي رقم إلا عبر `GRADE_REVISION` موثق بقرار `ACT-07` يحفظ القيمة قبل/بعد (`NFR-020`). | `FR-020`, `FR-021`, `FR-023`, `NFR-020` |
| `GRADE_APPEAL` | `PK`: `appeal_id`<br>`FK`: `request_id` (`UK`), `grade_record_id`, `student_id`, `approved_by_user_id`<br>`UK`: `(student_id, grade_record_id)` للاعتراض النشط | يمنع تكرار الاعتراض النشط لنفس المقرر في الدورة، ويتحقق من مهلة الاعتراض (`POL-09`)، ويحفظ توصية المدرس/اللجنة وقرار `ACT-07` النهائي (`UPHELD`/`AMENDED`)، ويُفعّل معاينة إعادة تقييم الترفع عند تغير حالة الرسوب إلى النجاح. | `FR-022`, `FR-023`, `POL-09` |

### 3.5 قرارات الترفع والاختصاص ذات الإصدارات، وطلبات الوثائق الرسمية

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `POLICY_VERSION` | `PK`: `policy_version_id`<br>`FK`: `approved_by_user_id`<br>`UK`: `(policy_code, version_no)` | يدير إصدارات السياسات المرتبطة بالعام الدراسي (`effective_academic_year`) والمرجع النظامي (`المادة 99` بسقف `4`؛ `المرسوم 167` بسقف `8` **حصراً لعام `2025-2026`**)؛ ويحمل وسم `is_experimental_demo` لإظهار التنبيه الإلزامي عند استخدام افتراضات تجريبية (`FR-043`). | `FR-024`–`FR-027`, `FR-043`, `POL-01`–`POL-06` |
| `PROGRESSION_RUN` و`PROGRESSION_DECISION` و`PROGRESSION_CARRIED_COURSE` | `PK`: `progression_run_id`, `progression_decision_id`, `carried_id`<br>`FK`: `policy_version_id`, `student_id`, `supersedes_decision_id`, `course_id`, `source_attempt_id`<br>`UK`: `(academic_year, run_version_no)`, `(student_id, progression_run_id)` | قرارات ترفع ذات إصدارات: لا تُعرض للطالب قبل اعتماد `ACT-07`، وتوثق رمز السياسة المطبقة والسقف المسموح وعدد المقررات المحمولة وأسماءها؛ وتدعم إنشاء إصدار لاحق يستبدل السابق (`supersedes_decision_id`) بعد مراجعة المعتمد إثر نجاح اعتراض (`FR-023`). | `FR-023`, `FR-024`, `FR-025`, `POL-01`, `POL-02` |
| `SPECIALIZATION_ROUND` و`SPECIALIZATION_CAPACITY` | `PK`: `round_id`, `capacity_id`<br>`FK`: `eligibility_policy_id`, `ranking_policy_id`, `specialization_id`<br>`UK`: `academic_year`, `(round_id, specialization_id)` | يضبط دورة اختصاص السنة الثالثة ونوافذها الزمنية، وسعات الاختصاصات، وسياسات الأهلية والمفاضلة وكسر التعادل (`POL-05`, `POL-06`). | `FR-026`, `FR-027`, `POL-05`, `POL-06` |
| `SPECIALIZATION_PREFERENCE_CARD` و`SPECIALIZATION_PREFERENCE_ITEM` | `PK`: `card_id`, `pref_item_id`<br>`FK`: `round_id`, `student_id`, `specialization_id`<br>`UK`: `(round_id, student_id)`, `confirmation_receipt_no`, `(card_id, specialization_id)`, `(card_id, rank_order)` | يمنع تكرار الاختصاص أو تكرار الترتيب في بطاقة الرغبات، ويغلق التعديل آلياً بانتهاء المهلة، ويصدر إيصالاً رقمياً بختم زمني. | `FR-026` |
| `SPECIALIZATION_ALLOCATION_RUN` و`SPECIALIZATION_DECISION` | `PK`: `alloc_run_id`, `spec_decision_id`<br>`FK`: `round_id`, `student_id`, `allocated_specialization_id`, `supersedes_decision_id`, `approved_by_user_id`<br>`UK`: `(round_id, run_version_no)`, `(alloc_run_id, student_id)` | يضمن فرزاً حتمياً قابلاً لإعادة الإنتاج، ويعرض تقرير حالات التعادل الحدي قبل اعتماد `ACT-07`، ولا يحدّث `STUDENT_PROFILE.current_specialization_id` إلا بعد الاعتماد، ويدعم التعديل المؤرخ عبر اعتراض مقبول (`FR-028`). | `FR-027`, `FR-028`, `POL-06` |
| `OFFICIAL_DOC_CATALOG` و`DOCUMENT_REQUEST` | `PK`: `doc_catalog_id`, `doc_request_id`<br>`FK`: `request_id` (`UK`), `doc_catalog_id`, `supporting_file_id`, `issued_file_id`, `approved_by_user_id`, `paper_handover_by_user_id`<br>`UK`: `doc_code` | يفصل أهلية الوثائق بين الطالب الحالي (`ACT-03`) والخريج (`ACT-04`) وفق `POL-10`، ويفرض اعتماد `ACT-07` للوثائق المصنفة بذلك قبل حالتها «جاهزة»، ويوسم النسخ التجريبية بالعلامة المائية (`FR-043`)، ويوثق التسليم الورقي بهوية الموظف وتوقيته (`FR-031`). | `FR-011`, `FR-029`–`FR-031`, `FR-043`, `POL-10` |

### 3.6 مجموعات العمل، موافقات الانضمام المقيدة بالنطاق، والوظائف والتسليمات

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `COURSE_GROUP` | `PK`: `group_id`<br>`FK`: `offering_id`, `section_id`, `created_by_teacher_id`<br>`UK`: `(offering_id, section_id, group_name)` | ينشئها المدرس (`ACT-05`) لمقرر أو شعبة مسندة إليه فقط؛ تحدد سعة قصوى اختيارية (`max_members`)، **ولا تحتوي أي كيان محادثة أو تعليقات بين الطلاب** (`FR-032`, `FR-038`). | `FR-032`, `FR-038` |
| `GROUP_JOIN_REQUEST` | `PK`: `join_request_id`<br>`FK`: `group_id`, `enrollment_id`, `decided_by_user_id`, `decided_via_grant_id`<br>`UK`: `(group_id, enrollment_id)` للطلب المعلق | يثبت الارتباط بـ `ENROLLMENT` أن الطالب مسجل فعلياً في الشعبة. يُبت في الطلب من المدرس المسند (`ACT-05`) أو من الموظف/المسؤول (`ACT-06`/`ACT-07`) المفوّض صراحةً ضمن نطاق الشعبة عبر `SCOPED_PERMISSION_GRANT` (`FR-044`)، مع حفظ هوية متخذ القرار وتوقيته (`decided_at`). | `FR-032`, `FR-044` |
| `GROUP_MEMBERSHIP` | `PK`: `membership_id`<br>`FK`: `group_id`, `enrollment_id`, `assigned_by_user_id`, `assigned_via_grant_id`<br>`UK`: `(group_id, enrollment_id)` للعضوية النشطة | يدعم التعيين المباشر (`DIRECT_ASSIGNMENT`) أو الانضمام المعتمد (`JOIN_REQUEST_APPROVED`)، مع احترام `max_members` وتحديد دور العضو (بما فيه ممثل التسليم المخول من المدرس لـ `FR-034`). **قيد عزل:** منح صلاحية إدارة العضوية لا يفتح قراءة أو تعديل `ASSIGNMENT_EVALUATION`. | `FR-032`, `FR-034`, `FR-044` |
| `ASSIGNMENT` | `PK`: `assignment_id`<br>`FK`: `offering_id`, `section_id`, `created_by_teacher_id`, `reference_file_id` | يحدد نطاق التسليم (`INDIVIDUAL`/`GROUP`)، الدرجة العظمى، الموعد النهائي المحكوم بساعة الخادم (`due_at`)، سياسة التسليم المتأخر، والصيغ المسموحة. | `FR-033` |
| `ASSIGNMENT_SUBMISSION` | `PK`: `submission_id`<br>`FK`: `assignment_id`, `student_id`, `group_id`, `submitted_by_user_id`, `submission_file_id`<br>`UK`: `receipt_code` | **قيد منطقي (`XOR`):** يرتبط التسليم إما بـ `student_id` (للوظيفة الفردية) أو بـ `group_id` (لوظيفة المجموعة)، مع تعدد الإصدارات قبل المهلة وإيصال بختم الخادم وعزل تام عن بقية الطلاب والمجموعات. | `FR-034`, `NFR-006`, `NFR-009` |
| `ASSIGNMENT_EVALUATION` | `PK`: `evaluation_id`<br>`FK`: `submission_id` (`UK`), `graded_by_teacher_id`, `annotated_file_id` | محصور بمدرس المقرر المسند (`ACT-05`) فقط (`0 <= score <= ASSIGNMENT.max_score`)؛ معزول تماماً عن الموظفين المفوّضين بإدارة عضوية المجموعات (`FR-032`) وعن بقية الطلاب (`FR-035`). | `FR-032`, `FR-035`, `NFR-006` |

### 3.7 المراسلات المنفصلة، الإعلانات والتعاميم، الإشعارات، وسجل التدقيق

| الكيان (`Entity`) | المفاتيح (`PK / FK / UK`) | أبرز الخصائص والقيود المنطقية (`Invariants`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| `TEACHER_STUDENT_THREAD` و`TEACHER_STUDENT_MESSAGE` | `PK`: `ts_thread_id`, `ts_message_id`<br>`FK`: `teacher_user_id`, `student_user_id`, `offering_id`, `assignment_id`, `sender_user_id`, `attachment_file_id` | قناة مراسلة أكاديمية مقيدة بـ `ACT-05` المسند للمقرر و`ACT-03` المسجل فيه فعلياً لهذا الفصل؛ الرسائل غير قابلة للتعديل بعد الإرسال، وتُؤرشف للقراءة فقط حسب `POL-11`. **استحالة التراسل بين الطلاب مضمونة بنيوياً (`FR-038`).** | `FR-036`, `FR-038`, `POL-11` |
| `TEACHER_EMPLOYEE_THREAD` و`TEACHER_EMPLOYEE_MESSAGE` | `PK`: `te_thread_id`, `te_message_id`<br>`FK`: `teacher_user_id`, `target_department_id`, `assigned_employee_id`, `offering_id`, `related_request_id`, `sender_user_id`, `attachment_file_id` | قناة إدارية مستقلة تماماً بين `ACT-05` و`ACT-06` (أو الوحدة المختصة) لمتابعة القاعات والكشوف والاعتراضات، معزولة كلياً عن أي دور طلابي (`ACT-02`/`ACT-03`/`ACT-04`). | `FR-037`, `FR-038`, `POL-11` |
| `COURSE_ANNOUNCEMENT` | `PK`: `course_ann_id`<br>`FK`: `offering_id`, `section_id`, `author_teacher_id`, `attachment_file_id` | إعلان مقرر/شعبة ينشره المدرس المسند لطلاب مقرره فقط، **دون أي كيان تعليقات طلابية** (يُوجَّه الاستفسار إلى `TEACHER_STUDENT_THREAD`). | `FR-038`, `FR-039` |
| `OFFICIAL_ANNOUNCEMENT` و`ANNOUNCEMENT_AUDIENCE_TARGET` | `PK`: `official_ann_id`, `target_id`<br>`FK`: `drafted_by_user_id`, `approved_by_user_id`, `official_ann_id`, `target_department_id`, `target_specialization_id` | أخبار وتعاميم رسمية يصوغها `ACT-06` ولا تُنشر إلا بعد اعتماد `ACT-07`، مع استهداف دقيق للأدوار والسنوات والاختصاصات وإمكانية السحب المؤرخ (`WITHDRAWN`). | `FR-040` |
| `NOTIFICATION` | `PK`: `notification_id`<br>`FK`: `recipient_user_id` | إشعارات الأحداث الموجهة للمستحقين فقط (نواقص، ردود طلبات، تحديث جدول امتحان، نشر تقييم أو علامة، رسالة جديدة، إعلان مقرر). | `FR-006`, `FR-018`, `FR-023`, `FR-035`, `FR-039`, `FR-045` |
| `AUDIT_LOG` | `PK`: `audit_id`<br>`FK`: `actor_user_id` (قابل للفراغ لمحاولات دخول غير مصادقة) | سجل تدقيق **للإضافة فقط (`Append-Only`)** لا يقبل التعديل أو الحذف حتى من `ACT-08`؛ يوثق الفاعل ودوره ونطاقه، والعملية، والكيان المتأثر، والقيم قبل/بعد، والسبب، ومصدر الطلب، والنتيجة (بما في ذلك محاولات خرق العزل والتراسل بين الطلاب، وعمليات عرض/تصدير التدقيق نفسه). | `FR-038`, `FR-042`, `FR-043`, `FR-044`, `NFR-017`, `NFR-020` |

---

## 4. مصفوفة ربط المتطلبات الوظيفية بالكيانات (`FR-to-Entity Mapping`)

| المتطلب | الكيانات الأساسية (`Primary Entities`) | الكيانات المساندة (`Supporting Entities`) | القيود والسياسات الحاكمة |
| :--- | :--- | :--- | :--- |
| `FR-001` | `REFERRAL_IMPORT_BATCH`, `CENTRAL_REFERRAL` | `AUDIT_LOG`, `SCOPED_PERMISSION_GRANT` | استيعاب محلي بلا `API` خارجي (`NFR-023`)، منع التكرار بـ `UK` |
| `FR-002` | `USER_ACCOUNT`, `ADMISSION_APPLICATION`, `SERVICE_REQUEST` | `CENTRAL_REFERRAL`, `AUDIT_LOG` | مطابقة إحالة `ELIGIBLE`، عزل دور `ACT-02` |
| `FR-003` | `ADMISSION_DOC_REQUIREMENT`, `APPLICATION_DOC_ITEM` | `ADMISSION_APPLICATION` | إلزامية جميع البنود قبل الإرسال (`POL-07`) |
| `FR-004` | `APPLICATION_DOC_UPLOAD`, `PRIVATE_FILE_ASSET` | `APPLICATION_DOC_ITEM` | تخزين خاص بلا روابط عامة، فحص `MIME/Magic Bytes` (`NFR-009`–`012`) |
| `FR-005` | `SERVICE_REQUEST`, `ADMISSION_APPLICATION`, `APPLICATION_DOC_ITEM` | `SCOPED_PERMISSION_GRANT`, `REQUEST_INTERNAL_NOTE` | حجز الطلب لمنع التضارب (`Claim/Lock`)، تقيد بالنطاق |
| `FR-006` | `APPLICATION_DOC_ITEM`, `REQUEST_VISIBLE_REPLY` | `ADMISSION_APPLICATION`, `NOTIFICATION`, `AUDIT_LOG` | إلزام تحديد سبب لكل بند مرفوض، حماية البنود المقبولة |
| `FR-007` | `APPLICATION_DOC_UPLOAD`, `APPLICATION_DOC_ITEM` | `PRIVATE_FILE_ASSET`, `ADMISSION_APPLICATION`, `AUDIT_LOG` | تعدد الإصدارات مع حفظ الأرشيف ووسم `updated_after_review` |
| **`FR-008`** | **`ORIGINAL_DOC_VERIFICATION`, `ADMISSION_APPLICATION`, `STUDENT_PROFILE`, `STUDENT_LIFECYCLE_EVENT`** | `APPLICATION_DOC_ITEM`, `USER_ACCOUNT`, `REQUEST_VISIBLE_REPLY`, `AUDIT_LOG` | **بوابة إلزامية:** منع `APPROVED` وتفعيل القيد (`ACT-02 -> ACT-03`) قبل توثيق استلام ومطابقة جميع الأصول المطلوبة واعتماد `ACT-07` (`POL-07`) |
| `FR-009` | `LEGACY_LINK_REQUEST`, `SERVICE_REQUEST`, `STUDENT_PROFILE` | `PRIVATE_FILE_ASSET`, `USER_ACCOUNT`, `AUDIT_LOG` | منع الربط المزدوج (`UK(user_id)` على `STUDENT_PROFILE`) (`POL-08`) |
| `FR-010` | `LEGACY_LINK_REQUEST`, `AUTH_SESSION`, `USER_ACCOUNT` | `STUDENT_PROFILE`, `AUDIT_LOG` | حجب البيانات قبل الاعتماد، تقييد المحاولات، إبطال فوري للجلسات عند فك الربط |
| `FR-011` | `STUDENT_PROFILE`, `STUDENT_LIFECYCLE_EVENT`, `USER_ACCOUNT` | `AUTH_SESSION`, `AUDIT_LOG` | انتقال `ACT-03 -> ACT-04` باعتماد `ACT-07` وإبطال الجلسات القديمة |
| `FR-012` | `CURRICULUM_PLAN`, `CURRICULUM_COURSE`, `COURSE_OFFERING`, `COURSE_SECTION` | `ACADEMIC_TERM`, `SECTION_SCHEDULE_SLOT`, `ROOM` | عرض المطروح المتوافق مع الخطة والاختصاص والسعة اللحظية |
| `FR-013` | `COURSE_PREREQUISITE`, `ENROLLMENT`, `COURSE_ATTEMPT`, `SECTION_SCHEDULE_SLOT` | `POLICY_VERSION`, `PROGRESSION_CARRIED_COURSE` | تحقق خادمي من المتطلبات السابقة والتعارض والعبء (`POL-03`) |
| `FR-014` | `ENROLLMENT`, `ENROLLMENT_SECTION`, `COURSE_SECTION`, `SEAT_SWAP_TRANSACTION` | `AUDIT_LOG` | حماية ذرية للمقعد الأخير وعدم التكرار (`NFR-013`, `NFR-015`) |
| `FR-015` | `SEAT_SWAP_TRANSACTION`, `ENROLLMENT_SECTION`, `COURSE_SECTION` | `ACADEMIC_TERM`, `AUDIT_LOG` | تبديل ذري لا يفقد المقعد القديم ضمن النافذة (`NFR-014`, `POL-04`) |
| `FR-016` | `ENROLLMENT_EXCEPTION_REQUEST`, `SERVICE_REQUEST` | `ENROLLMENT`, `NOTIFICATION`, `AUDIT_LOG` | توصية `ACT-06` واعتماد `ACT-07` الحصري مع سبب موثق |
| `FR-017` | `SECTION_SCHEDULE_SLOT`, `ENROLLMENT_SECTION`, `STAFF_ASSIGNMENT` | `COURSE_SECTION`, `ROOM` | توليد جدول الطالب الشخصي وجدول المدرس للشعب المسندة فقط |
| `FR-018` | `EXAM_SCHEDULE_VERSION`, `EXAM_SESSION`, `EXAM_ROOM_ALLOCATION`, `STUDENT_EXAM_SEAT` | `NOTIFICATION`, `AUDIT_LOG` | حجب المسودات قبل اعتماد `ACT-07` وإشعار المتأثرين فقط بالتحديث |
| `FR-019` | `SECTION_SCHEDULE_SLOT`, `EXAM_SESSION`, `EXAM_ROOM_ALLOCATION`, `STAFF_ASSIGNMENT` | `ROOM`, `EXAM_SCHEDULE_VERSION` | كشف تعارض القاعة والمدرس والامتحان قبل الاعتماد |
| `FR-020` | `COURSE_ATTEMPT`, `GRADE_RECORD` | `STAFF_ASSIGNMENT`, `AUDIT_LOG` | فصل الإدخال (`ACT-05`) والمراجعة (`ACT-06`) عن الاعتماد والنشر (`ACT-07`)، وقفل بعد النشر |
| `FR-021` | `GRADE_RECORD`, `COURSE_ATTEMPT`, `STUDENT_PROFILE` | `COURSE_OFFERING`, `ACADEMIC_TERM` | عزل سجل الطالب (`Anti-IDOR` `NFR-006`)، عرض النسخة المنشورة فقط |
| `FR-022` | `GRADE_APPEAL`, `SERVICE_REQUEST` | `GRADE_RECORD`, `ACADEMIC_TERM`, `AUDIT_LOG` | منع الاعتراض خارج المهلة (`POL-09`) ومنع ازدواجية الاعتراض النشط |
| `FR-023` | `GRADE_APPEAL`, `GRADE_RECORD`, `GRADE_REVISION` | `PROGRESSION_DECISION`, `NOTIFICATION`, `AUDIT_LOG` | اعتماد حصري لـ `ACT-07`، حفظ قبل/بعد، ومعاينة أثر الترفع قبل تعديل القرار المنشور |
| `FR-024` | `POLICY_VERSION`, `PROGRESSION_RUN`, `PROGRESSION_DECISION`, `PROGRESSION_CARRIED_COURSE` | `COURSE_ATTEMPT`, `GRADE_RECORD`, `AUDIT_LOG` | المادة `99` (`4` مقررات) كقاعدة عامة؛ المرسوم `167` (`8` مقررات) **حصراً لـ `2025-2026`** (`POL-01`, `POL-02`) |
| `FR-025` | `PROGRESSION_DECISION`, `PROGRESSION_CARRIED_COURSE`, `POLICY_VERSION` | `STUDENT_PROFILE` | حجب القرار قبل اعتماد `ACT-07`، شفافية المرجع والوسم التجريبي (`FR-043`) |
| `FR-026` | `SPECIALIZATION_ROUND`, `SPECIALIZATION_PREFERENCE_CARD`, `SPECIALIZATION_PREFERENCE_ITEM` | `POLICY_VERSION`, `PROGRESSION_DECISION`, `SPECIALIZATION` | تحقق الأهلية (`POL-05`)، منع تكرار الرغبة، إغلاق بانتهاء المهلة |
| `FR-027` | `SPECIALIZATION_ALLOCATION_RUN`, `SPECIALIZATION_DECISION`, `SPECIALIZATION_CAPACITY` | `POLICY_VERSION`, `SPECIALIZATION_PREFERENCE_CARD`, `AUDIT_LOG` | فرز حتمي قابل للإعادة، تقرير تعادل حدي لـ `ACT-07` (`POL-06`) |
| `FR-028` | `SPECIALIZATION_DECISION`, `STUDENT_PROFILE`, `SERVICE_REQUEST` | `NOTIFICATION`, `AUDIT_LOG` | تحديث التخصص بعد اعتماد `ACT-07` فقط ودعم اعتراض مؤرخ |
| `FR-029` | `OFFICIAL_DOC_CATALOG`, `DOCUMENT_REQUEST`, `SERVICE_REQUEST` | `PRIVATE_FILE_ASSET`, `STUDENT_PROFILE` | فصل كتالوج `ACT-03` عن `ACT-04` (`POL-10`) |
| `FR-030` | `DOCUMENT_REQUEST`, `SERVICE_REQUEST` | `OFFICIAL_DOC_CATALOG`, `REQUEST_VISIBLE_REPLY`, `REQUEST_INTERNAL_NOTE`, `AUDIT_LOG` | إلزام اعتماد `ACT-07` للوثائق المصنفة بذلك قبل حالتها «جاهزة» |
| `FR-031` | `DOCUMENT_REQUEST`, `PRIVATE_FILE_ASSET` | `NOTIFICATION`, `AUDIT_LOG` | تحميل خاص مصادق أو توثيق التسليم الورقي بهوية الموظف والتوقيت |
| **`FR-032`** | **`COURSE_GROUP`, `GROUP_JOIN_REQUEST`, `GROUP_MEMBERSHIP`** | **`SCOPED_PERMISSION_GRANT`, `STAFF_ASSIGNMENT`, `ENROLLMENT`, `AUDIT_LOG`** | **إنشاء من المدرس؛ التعيين والبت في الانضمام من المدرس أو الموظف/المسؤول المفوّض ضمن نطاق الشعبة (`FR-044`)؛ اشتراط تسجيل الطالب والسعة؛ لا دردشة طلابية ولا وصول لعلامات الوظائف** |
| `FR-033` | `ASSIGNMENT`, `PRIVATE_FILE_ASSET` | `COURSE_OFFERING`, `COURSE_SECTION`, `STAFF_ASSIGNMENT` | فرض المهلة بساعة الخادم وحصر الظهور بشعبة المقرر |
| `FR-034` | `ASSIGNMENT_SUBMISSION`, `PRIVATE_FILE_ASSET` | `ASSIGNMENT`, `COURSE_GROUP`, `GROUP_MEMBERSHIP` | قيد `XOR` (فردي/مجموعة)، تعدد إصدارات قبل المهلة، عزل التسليمات |
| `FR-035` | `ASSIGNMENT_EVALUATION` | `ASSIGNMENT_SUBMISSION`, `PRIVATE_FILE_ASSET`, `NOTIFICATION` | محصور بمدرس المقرر (`ACT-05`)، نطاق درجة `[0..max_score]`، عزل عن بقية الطلاب والموظفين |
| `FR-036` | `TEACHER_STUDENT_THREAD`, `TEACHER_STUDENT_MESSAGE` | `COURSE_OFFERING`, `ENROLLMENT`, `PRIVATE_FILE_ASSET`, `NOTIFICATION` | مقيد بسياق المقرر المسجل فيه الطالب، رسائل غير قابلة للتعديل (`POL-11`) |
| `FR-037` | `TEACHER_EMPLOYEE_THREAD`, `TEACHER_EMPLOYEE_MESSAGE` | `DEPARTMENT`, `SERVICE_REQUEST`, `COURSE_OFFERING`, `PRIVATE_FILE_ASSET` | قناة إدارية بين المدرس والموظف معزولة تماماً عن الطلاب |
| `FR-038` | `TEACHER_STUDENT_THREAD`, `TEACHER_EMPLOYEE_THREAD`, `COURSE_GROUP`, `COURSE_ANNOUNCEMENT` | `AUDIT_LOG` | منع بنيوي كامل للتراسل بين الطلاب وتوثيق محاولات الخرق في `AUDIT_LOG` |
| `FR-039` | `COURSE_ANNOUNCEMENT` | `COURSE_OFFERING`, `COURSE_SECTION`, `PRIVATE_FILE_ASSET`, `NOTIFICATION` | حصر النشر بمدرس الشعبة والظهور لطلابها فقط، بلا تعليقات طلابية |
| `FR-040` | `OFFICIAL_ANNOUNCEMENT`, `ANNOUNCEMENT_AUDIENCE_TARGET` | `NOTIFICATION`, `AUDIT_LOG` | حجب المسودة قبل اعتماد `ACT-07`، استهداف جمهور محدد، وسحب مؤرخ |
| `FR-041` | `SERVICE_REQUEST`, `STAFF_ASSIGNMENT`, `SCOPED_PERMISSION_GRANT` | `DEPARTMENT`, `AUDIT_LOG` | حصر الطوابير بـ `ACT-06`/`ACT-07` حسب النطاق وإعادة التعيين الإشرافي |
| `FR-042` | `AUDIT_LOG` | `USER_ACCOUNT`, `SCOPED_PERMISSION_GRANT` | قراءة وتصدير فقط لـ `ACT-07`/`ACT-08` مع تسجيل عملية الاستعراض/التصدير كحدث تدقيق |
| `FR-043` | `POLICY_VERSION`, `STUDENT_PROFILE`, `DOCUMENT_REQUEST`, `AUDIT_LOG` | جميع الكيانات ذات وسم `is_synthetic_demo` | وسم البيانات والسياسات التجريبية وعلامة مائية «نسخة تجريبية — غير رسمية» (`NFR-022`) |
| **`FR-044`** | **`PERMISSION_DEFINITION`, `SCOPED_PERMISSION_GRANT`, `STAFF_ASSIGNMENT`** | **`USER_ACCOUNT`, `STAFF_PROFILE`, `DEPARTMENT`, `AUDIT_LOG`** | **إسناد وتعديل وسحب المسؤوليات المقيدة بالنطاق من لوحة الإدارة (بما فيها عضوية المجموعات)، منع الترقية الذاتية، حظر الاعتماد الأكاديمي على `ACT-08`، وحفظ الأثر التاريخي** |
| **`FR-045`** | **`SERVICE_REQUEST`, `REQUEST_VISIBLE_REPLY`, `REQUEST_INTERNAL_NOTE`** | **`PRIVATE_FILE_ASSET`, `SCOPED_PERMISSION_GRANT`, `NOTIFICATION`, `AUDIT_LOG`** | **تواصل مرتبط بالطلب فقط؛ عزل تام بين الردود الظاهرة للطالب والملاحظات الداخلية؛ بقاء السلسلة عبر الإرجاع والإحالة؛ رفض الرد خارج النطاق أو في الحالات المغلقة** |

| `FR-046` | `SERVICE_REQUEST` | تفاصيل القيد والوثائق والاعتراضات | سجل مشترك مع بوابات اعتماد وصلاحيات خاصة بكل نوع. |

---

## 5. خريطة التضمين مقابل الإسناد والذرية في `MongoDB` (منفصلة عن المخطط المنطقي)

> **تنويه معماري:** يصف هذا القسم قرارات التمثيل المادي والذرية المقترحة لقاعدة البيانات `MongoDB` بوصفها **طبقة تنفيذية منفصلة عن المخطط المنطقي (`Logical ERD`)** في القسمين `2` و`3`، ودون تضمين أي نصوص مخططات (`Schema Scripts`) أو شيفرة برمجية.

### 5.1 قرارات التضمين (`Embedding`) مقابل الإسناد (`Referencing`)

| المجموعة / الكيانات المنطقية | النمط المقترح | المبرر المعماري وضوابط العزل والأداء |
| :--- | :---: | :--- |
| `SECTION_SCHEDULE_SLOT` داخل `course_sections` | **تضمين (`Embed`)** | عدد الجلسات الأسبوعية للشعبة محدود جداً (`1`–`4` جلسات)، وتُقرأ دائماً مع بيانات الشعبة عند بناء الجدول وفحص التعارض (`FR-017`, `FR-019`). |
| `EXAM_ROOM_ALLOCATION` داخل `exam_sessions` | **تضمين (`Embed`)** | توزيع القاعات لجلسة امتحان محدودة العدد وتُدار ضمن إصدار جدول واحد (`FR-018`)، بينما يبقى `student_exam_seats` مجموعة مستقلة بالإسناد لحجمه المرتبط بعدد الطلاب. |
| `SPECIALIZATION_PREFERENCE_ITEM` داخل `specialization_preference_cards` | **تضمين (`Embed`)** | قائمة رغبات صغيرة ومحدودة العدد (`1`–`N` اختصاصاً) تُحفظ وتُقرأ وتُفرز كوحدة واحدة (`FR-026`, `FR-027`). |
| `ANNOUNCEMENT_AUDIENCE_TARGET` داخل `official_announcements` | **تضمين (`Embed`)** | قواعد استهداف محدودة العدد تُفهرس لتصفية التعاميم السارية حسب الدور والقسم والاختصاص (`FR-040`). |
| `PROGRESSION_CARRIED_COURSE` (لقطة موجزة) داخل `progression_decisions` | **تضمين (`Embed`)** | عدد المقررات المحمولة محدود قانونياً (حتى `4` أو `8` لـ `2025-2026`)، وتضمين اللقطة يضمن ثبات القرار التاريخي (`FR-024`, `FR-025`) مع الإسناد إلى `course_id`. |
| `APPLICATION_DOC_UPLOAD` (سجل الإصدارات) و`ORIGINAL_DOC_VERIFICATION` مقابل `application_doc_items` | **تضمين محدود أو إسناد (`Hybrid`)** | يمكن تضمين ملخص تاريخ الإصدارات والتحققات داخل `application_doc_items` لمحدودية دورات الإرجاع، مع إبقاء `private_file_assets` في **مجموعة مستقلة بالإسناد** لعزل الصلاحيات وبث الملفات (`NFR-009`–`012`). |
| `USER_ACCOUNT` ↔ `STUDENT_PROFILE` ↔ `STAFF_PROFILE` | **إسناد (`Reference`)** | دورات حياة مستقلة؛ يتيح وجود سجلات طلاب قديمة غير مربوطة بعد (`FR-009`) مع فهرس فريد جزئي على `user_id` لمنع الربط المزدوج. |
| `SCOPED_PERMISSION_GRANT` و`STAFF_ASSIGNMENT` | **إسناد (`Reference`)** | نمو تاريخي مستمر عبر الفصول وعمليات السحب وإعادة الإسناد؛ يتطلب استعلامات تفويض سريعة مفهرسة على `(user_id, grant_status, scope_type, scope_entity_id)` (`FR-044`). |
| `COURSE_SECTION` ↔ `ENROLLMENT` ↔ `SEAT_SWAP_TRANSACTION` | **إسناد (`Reference`)** | نقاط تنافس عالية على الكتابة (`Write Contention`)؛ فصلها يمنع تضخم وثيقة الشعبة ويتيح تحديث عداد `enrolled_count` ذرياً دون قفل غير ضروري (`NFR-013`, `NFR-014`). |
| `SERVICE_REQUEST` ↔ `REQUEST_VISIBLE_REPLY` مقابل `REQUEST_INTERNAL_NOTE` | **إسناد في مجموعتين منفصلتين (`Separate Collections`)** | عدد الردود والملاحظات غير محدد سلفاً، والأهم أن فصل `request_visible_replies` عن `request_internal_notes` في مجموعتين مستقلتين يضيف حاجزاً وقائياً إضافياً ضد أي تسرب عرضي للملاحظات الداخلية إلى الطالب (`FR-045`). |
| `TEACHER_STUDENT_*` مقابل `TEACHER_EMPLOYEE_*` | **إسناد في مجموعات منفصلة كلياً** | فصل مادي كامل بين قناة `teacher_student_threads/messages` وقناة `teacher_employee_threads/messages` لتعزيز عزل المراسلات ومنع التراسل بين الطلاب (`FR-036`–`FR-038`). |
| `COURSE_GROUP` و`GROUP_MEMBERSHIP` مقابل `ASSIGNMENT_EVALUATION` | **إسناد (`Reference`)** | يضمن أن الاستعلامات الإدارية المخوّلة بإدارة العضوية (`FR-032`) لا تلامس مطلقاً مجموعة تقييمات الوظائف المحصورة بـ `ACT-05` (`FR-035`). |
| `AUDIT_LOG` | **مجموعة مستقلة للإضافة فقط (`Append-Only Collection`)** | نمو غير محدود وتقييد صلاحيات قاعدة البيانات على `Insert` و`Find` فقط دون `Update`/`Delete`، مع فهرسة زمنية وبحسب الفاعل والكيان (`FR-042`, `NFR-017`). |

### 5.2 حدود الذرية والتزامن (`Atomicity & Concurrency Boundaries`)

| العملية الحرجة | المجموعات المتأثرة | آلية الذرية ومنع التضارب (`MongoDB`) | المتطلبات |
| :--- | :--- | :--- | :--- |
| **حجز مقعد وتسجيل شعب مرتبطة (نظري + عملي)** | `course_sections`, `enrollments`, `seat_swap_transactions`, `audit_logs` | معاملة متعددة الوثائق (`ACID Transaction`) + تحديث ذري مشروط (`enrolled_count < max_capacity` و`version_no`) لكل شعبة مرتبطة + فهرس فريد على `(student_id, offering_id)` النشط + مفتاح عدم تكرار (`idempotency_key`) + إعادة محاولة محدودة بتراجع أسي وتشتيت عشوائي عند `WriteConflict`. | `FR-014`, `NFR-013`, `NFR-015`, `NFR-016` |
| **تبديل الشعبة الذري (`Atomic Swap`)** | `course_sections` (القديمة والجديدة), `enrollments`, `seat_swap_transactions`, `audit_logs` | معاملة واحدة متعددة الوثائق تحرر مقعد الشعبة القديمة (`enrolled_count > 0`) وتحجز مقعد الشعبة الجديدة (`enrolled_count < max_capacity`) معاً؛ أي فشل في الشعبة الهدف يُلغي المعاملة كاملة ويبقي المقعد القديم محفوظاً. | `FR-015`, `NFR-014`, `NFR-015`, `NFR-016` |
| **الاعتماد النهائي لقيد المستجد وتفعيل الصفة** | `application_doc_items`, `admission_applications`, `service_requests`, `student_profiles`, `user_accounts`, `student_lifecycle_events`, `audit_logs` | معاملة متعددة الوثائق تتحقق أولاً من أن جميع البنود التي تتطلب أصلاً ورقياً تحمل حالة `RECEIVED_VERIFIED` (`FR-008`)، ثم تعتمد الطلب، وتنشئ/تفعّل ملف الطالب، وتنقل الدور من `ACT-02` إلى `ACT-03` مع رفع `session_version`، وتوثق الحدث. | `FR-008`, `NFR-008`, `NFR-017` |
| **الربط الآمن لسجل طالب قديم** | `legacy_link_requests`, `service_requests`, `student_profiles`, `user_accounts`, `audit_logs` | معاملة متعددة الوثائق مسنودة بتحديث مشروط لسجل الطالب يمنع إسناده إلى حساب ثانٍ، وفهرس فريد جزئي على `student_profiles.user_id` يمنع إسناد الحساب نفسه إلى سجلين، مع إبطال الجلسات عند أي فك ربط تصحيحي (`FR-010`). | `FR-009`, `FR-010`, `NFR-008` |
| **قبول طلب انضمام أو تعيين عضو في مجموعة عمل** | `course_groups`, `group_join_requests`, `group_memberships`, `audit_logs` | معاملة متعددة الوثائق تتحقق من فعالية `ENROLLMENT` في الشعبة، وفعالية التفويض المقيد بالنطاق (`FR-044`) أو الإسناد التدريسي، وتطبق شرط السعة (`current_members < max_members` إن وُجد) ذرياً قبل إنشاء العضوية وتحديث الطلب. | `FR-032`, `FR-044` |
| **اعتماد نشر العلامات أو تعديل علامة بعد اعتراض** | `grade_records`, `grade_revisions`, `grade_appeals`, `service_requests`, `audit_logs` | معاملة متعددة الوثائق تُصدر نسخة نتيجة جديدة وتُعلّم السابقة كـ `SUPERSEDED` وتنشئ سجل `grade_revisions` (قبل/بعد) وتغلق الاعتراض وتوسم حاجة الترفع للمعاينة لدى المعتمد، دون حذف أو طمس للقيمة السابقة (`NFR-020`). | `FR-020`, `FR-023`, `NFR-020` |
| **نشر قرارات الترفع أو فرز الاختصاص** | `progression_runs` / `specialization_allocation_runs`, `progression_decisions` / `specialization_decisions`, `student_profiles`, `audit_logs` | معاملة اعتماد تنقل الجولة إلى `APPROVED_PUBLISHED`، وتستبدل أي قرار سابق (`is_current = false` للقديم و`true` للجديد)، وتحدّث مسار الطالب/اختصاصه في `student_profiles` بصورة متسقة بعد اعتماد `ACT-07` حصراً. | `FR-024`, `FR-027`, `FR-028` |
| **حجز طلب للمراجعة في الطابور (`Claim/Lock`)** | `service_requests`, `audit_logs` | تحديث ذري مشروط على وثيقة واحدة (`claimed_by_user_id == null` أو انتهاء القفل) يمنع مراجعين متزامنين من تعديل قرارات الطلب ذاته (`FR-005`, `FR-041`). | `FR-005`, `FR-041` |

---

## 6. نقاط المراجعة المفتوحة قبل اعتماد المسودة

تُعرض هذه المسودة للمراجعة والموافقة قبل الانتقال إلى تصميم واجهات `API` والمخططات التنفيذية، مع التأكيد على النقاط التالية:
1. **تأكيد السياسات المحلية المعلقة (`POL-01`–`POL-12`):** يعتمد التصميم المنطقي على تهيئة جميع القواعد غير المؤكدة داخل `POLICY_VERSION` و`ADMISSION_DOC_REQUIREMENT` و`OFFICIAL_DOC_CATALOG`، ولم تُدرج أي قاعدة رسمية غير موثقة في `01-requirements.md`.
2. **سجل الطلبات الموحّد (`SERVICE_REQUEST`) — قرار معتمد:** يشترك القيد والوثائق والاعتراضات في سجل التتبع والتواصل، ويحتفظ كل نوع ببياناته وشروطه وصلاحياته (`FR-046`). يشترط قيد المستجد توثيق استلام الأصول المطلوبة ومطابقتها قبل الاعتماد (`FR-008`). اختيار تغليف أنواع أخرى اقتراح تصميمي قابل للمراجعة.
3. **نمذجة الشعب المرتبطة (`linked_parent_section_id` + `ENROLLMENT_SECTION`):** يُرجى تأكيد كفاية ربط شعبة العملي/الحلقة بشعبة النظري الأب، أم وجود مقررات تتطلب أكثر من نوع شعبة مرتبطة في الوقت ذاته (النموذج الحالي يدعم عدة شعب مرتبطة عبر `ENROLLMENT_SECTION`).
4. **فصل `COURSE_ATTEMPT` عن `ENROLLMENT`:** يُرجى تأكيد اعتماد هذا الفصل لدعم إعادة المحاولات والامتحانات التكميلية والمقررات المحمولة عبر الفصول والدورات الامتحانية دون تضارب مع سجلات التسجيل الفصلي.
5. **الانتقال إلى المرحلة التالية:** بعد اعتماد هذه المسودة، نستكمل حالات الاستخدام ونراجع النموذج على ضوئها، ثم ننتقل إلى عقود الواجهات ومصفوفة اختبارات الصلاحيات والتزامن.
