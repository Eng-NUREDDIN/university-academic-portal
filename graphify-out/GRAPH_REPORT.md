# Graph Report - project  (2026-12-25)

## Corpus Check
- 102 files · ~69,563 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .example 3, (none) 2)

## Summary
- 1040 nodes · 2093 edges · 68 communities (50 shown, 18 thin omitted)
- Extraction: 85% EXTRACTED · 15% INFERRED · 0% AMBIGUOUS · INFERRED: 308 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `90d9c438`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MongoService
- App
- courses.page.ts
- App
- MongoService
- BE/package.json
- ref_angular_core
- management/src/app/platform/auth.service.ts
- management/src/environments/environment.production.ts
- management/src/environments/environment.stage.ts
- .getDb
- student/src/environments/environment.production.ts
- student/src/environments/environment.stage.ts
- GradesRepository
- RegistrationRepository
- AuthService
- .getCurrentUser
- 3. حالات الاستخدام التفصيلية (`UC-01` إلى `UC-20`)
- application/auth.service.ts
- management/package.json
- student/package.json
- options
- options
- @nestjs/common
- DocumentsRepository
- 2. المخططات المنطقية للكيانات والعلاقات (`Mermaid ER Diagrams`)
- admissions.repository.ts
- mongodb
- ci.yml
- scripts
- auth.controller.ts
- courses.page.ts
- compilerOptions
- FeaturePage
- FeaturePage
- FeaturePage
- FeaturePage
- compilerOptions
- compilerOptions
- docs/README.md
- 5.2 المجموعة أ: إحالة القبول المركزي وتسجيل الطالب المستجد ودورة الوثائق
- FeaturePage
- وثيقة المتطلبات والجهات الفاعلة — الحزمة S01 (بوابة الطالب والخدمات الأكاديمية الرقمية)
- AuthService
- FeaturePage
- FeaturePage
- AuthService
- mongodb
- LoginPage
- DESIGN.md — University Academic Portal Design System
- 5.11 المجموعة ي: الحوكمة، الطوابير، التدقيق، والبيئة التجريبية
- 6. المتطلبات غير الوظيفية (`Non-Functional Requirements`)
- 5.10 المجموعة ط: المراسلات الرسمية والإعلانات والأخبار والتعاميم
- 5. المتطلبات الوظيفية (`Functional Requirements`)
- 5.4 المجموعة ج: تسجيل المقررات والشعب، الأهلية، وتبديل الشعب
- 5.7 المجموعة و: الترفع، حمل المقررات، ورغبات اختصاص السنة الثالثة
- 5.6 المجموعة هـ: العلامات المنشورة وطلبات الاعتراض والتدقيق
- 5.9 المجموعة ح: مجموعات العمل للمقررات والوظائف/التكليفات
- مخططات النظام
- خطة العمل الداخلية لمشروع التخرج
- تصميم وتشغيل MongoDB 9.0.9 المحلي
- 1. بطاقة الوثيقة والملخص التنفيذي
- 4. الجهات الفاعلة ومعرفاتها المستقرة ومصفوفة العزل
- 5.5 المجموعة د: الجداول الدراسية وجداول الامتحانات
- 5.8 المجموعة ز: طلبات الوثائق والشهادات الرسمية
- الأساس الأكاديمي للنظام الجامعي
- ops/README.md
- University Academic Portal

## God Nodes (most connected - your core abstractions)
1. `PublicUser` - 52 edges
2. `@nestjs/common` - 31 edges
3. `AdmissionsRepository` - 27 edges
4. `MongoService` - 25 edges
5. `RegistrationRepository` - 25 edges
6. `GradesRepository` - 22 edges
7. `AuthService` - 21 edges
8. `AdmissionsService` - 21 edges
9. `WorkgroupsRepository` - 19 edges
10. `RegistrationService` - 18 edges

## Surprising Connections (you probably didn't know these)
- `LoginResult` --references--> `PublicUser`  [EXTRACTED]
  BE/src/features/auth/application/auth.service.ts → BE/src/features/auth/domain/auth.types.ts

## Import Cycles
- None detected.

## Communities (68 total, 18 thin omitted)

### Community 0 - "MongoService"
Cohesion: 0.21
Nodes (3): getHealth(), HealthModule, HealthController

### Community 1 - "App"
Cohesion: 0.20
Nodes (3): App, routes, authInterceptor()

### Community 2 - "courses.page.ts"
Cohesion: 0.13
Nodes (16): routes, DocCatalogItem, DocRequestItem, GradeItem, ObjectionItem, DIGITAL_LABELS, DocItem, ORIGINAL_LABELS (+8 more)

### Community 4 - "MongoService"
Cohesion: 0.19
Nodes (3): AuthSessionDoc, AuthRepository, MongoService

### Community 5 - "BE/package.json"
Cohesion: 0.05
Nodes (35): dependencies, mongodb@^7.10.1, @nestjs/common@12.7.6, @nestjs/core@12.7.6, @nestjs/platform-express@12.7.6, reflect-metadata@^0.2.2, rxjs@^7.8.2, devDependencies (+27 more)

### Community 6 - "ref_angular_core"
Cohesion: 0.26
Nodes (3): HomePage, authGuard(), HomePage

### Community 7 - "management/src/app/platform/auth.service.ts"
Cohesion: 0.13
Nodes (15): ManagedSection, OfferingsPayload, TermInfo, DocQueueItem, OpsTab, StaffGrade, StaffObjection, WorkgroupItem (+7 more)

### Community 10 - ".getDb"
Cohesion: 0.08
Nodes (11): AdmissionsService, AdmissionApplicationDoc, InternalNoteDoc, VisibleReplyDoc, AdmissionsRepository, PublicUser, WorkgroupsService, WorkgroupDoc (+3 more)

### Community 13 - "GradesRepository"
Cohesion: 0.09
Nodes (8): GradesService, computeLetterLabel(), GradeObjectionDoc, GradeStatus, ObjectionStatus, StudentGradeDoc, GradesRepository, GradesController

### Community 14 - "RegistrationRepository"
Cohesion: 0.12
Nodes (13): RegistrationService, sectionsOverlap(), timeToMinutes(), AcademicTermDoc, ActiveEnrollmentView, CourseCatalogItemView, CourseDoc, CourseEnrollmentDoc (+5 more)

### Community 16 - ".getCurrentUser"
Cohesion: 0.11
Nodes (3): AdmissionsController, RegistrationController, WorkgroupsController

### Community 17 - "3. حالات الاستخدام التفصيلية (`UC-01` إلى `UC-20`)"
Cohesion: 0.05
Nodes (39): 1.1 الضوابط المحورية المؤكدة الحاكمة لجميع حالات الاستخدام, 1. بطاقة الوثيقة والمرجعية ونطاق المراجعة, 2. دليل الجهات الفاعلة المستقرة المستخدمة في حالات الاستخدام, 3. حالات الاستخدام التفصيلية (`UC-01` إلى `UC-20`), 4.1 مصفوفة حالات الاستخدام مقابل الجهات الفاعلة والمتطلبات والسياسات والكيانات, 4.2 التحقق العكسي لتغطية جميع المتطلبات الوظيفية (`FR-001` إلى `FR-046`), 4. مصفوفة الربط المرجعي والتغطية (`Cross-Reference Matrix`), 5. نقاط المراجعة المفتوحة قبل الاعتماد النهائي للمسودة (+31 more)

### Community 18 - "application/auth.service.ts"
Cohesion: 0.15
Nodes (13): LoginResult, ActorRole, isRoleAllowedForPortal(), MANAGEMENT_PORTAL_ROLES, ManagementRole, PortalType, ROLE_LABELS_AR, STUDENT_PORTAL_ROLES (+5 more)

### Community 19 - "management/package.json"
Cohesion: 0.08
Nodes (31): dependencies, @angular/common@22.3.4, @angular/compiler@22.3.4, @angular/core@22.3.4, @angular/platform-browser@22.3.4, @angular/router@22.3.4, rxjs@^7.8.2, tslib@^2.8.1 (+23 more)

### Community 20 - "student/package.json"
Cohesion: 0.08
Nodes (31): dependencies, @angular/common@22.3.4, @angular/compiler@22.3.4, @angular/core@22.3.4, @angular/platform-browser@22.3.4, @angular/router@22.3.4, rxjs@^7.8.2, tslib@^2.8.1 (+23 more)

### Community 21 - "options"
Cohesion: 0.06
Nodes (30): build, serve, builder, configurations, defaultConfiguration, options, development, production (+22 more)

### Community 22 - "options"
Cohesion: 0.06
Nodes (30): build, serve, builder, configurations, defaultConfiguration, options, development, production (+22 more)

### Community 23 - "@nestjs/common"
Cohesion: 0.13
Nodes (11): AdmissionsModule, AuthModule, DocumentsModule, DocRequestStatus, DOCUMENT_CATALOG, DocumentCatalogItem, GradesModule, RegistrationModule (+3 more)

### Community 24 - "DocumentsRepository"
Cohesion: 0.11
Nodes (4): DocumentsService, DocumentRequestDoc, DocumentsRepository, DocumentsController

### Community 25 - "2. المخططات المنطقية للكيانات والعلاقات (`Mermaid ER Diagrams`)"
Cohesion: 0.08
Nodes (24): 1.1 مبادئ النمذجة المنطقية المعتمدة, 1. بطاقة الوثيقة، النطاق، وضوابط المراجعة, 2.1 دورة حياة الحساب والطالب، الصلاحيات المقيدة بالنطاق، وتعيينات الكادر, 2.2 الإحالة المركزية، طلب التسجيل، الوثائق والأصول الإلزامية، والتواصل داخل الطلب, 2.3 الخطط الدراسية، طرح المقررات والشعب المرتبطة، الجداول الدراسية والامتحانات, 2.4 التسجيل، تبديل المقاعد الذري، الاستثناءات، المحاولات، النتائج والاعتراضات, 2.5 قرارات الترفع والاختصاص ذات الإصدارات المرجعية، وطلبات الوثائق الرسمية, 2.6 مجموعات العمل، موافقات الانضمام المقيدة بالنطاق، والوظائف والتسليمات (+16 more)

### Community 26 - "admissions.repository.ts"
Cohesion: 0.30
Nodes (9): APPLICATION_STATUS_AR, ApplicationDocItemDoc, ApplicationStatus, AuditLogDoc, CentralReferralDoc, DigitalDocStatus, OriginalDocStatus, OriginalVerificationDoc (+1 more)

### Community 27 - "mongodb"
Cohesion: 0.12
Nodes (16): interval, retries, start_period, test, timeout, command, container_name, healthcheck (+8 more)

### Community 28 - "ci.yml"
Cohesion: 0.12
Nodes (15): jobs, verify, name, on, pull_request, push, permissions, contents (+7 more)

### Community 29 - "scripts"
Cohesion: 0.12
Nodes (15): engines, node, name, private, scripts, build, db:down, db:seed (+7 more)

### Community 30 - "auth.controller.ts"
Cohesion: 0.21
Nodes (3): LoginInput, AuthController, extractBearerToken()

### Community 31 - "courses.page.ts"
Cohesion: 0.33
Nodes (5): ActiveEnrollment, CatalogPayload, CourseItem, SectionView, TermInfo

### Community 32 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, emitDecoratorMetadata, experimentalDecorators, module, moduleResolution, outDir, rootDir, skipLibCheck (+4 more)

### Community 37 - "compilerOptions"
Cohesion: 0.20
Nodes (9): angularCompilerOptions, strictTemplates, compilerOptions, experimentalDecorators, module, skipLibCheck, strict, target (+1 more)

### Community 38 - "compilerOptions"
Cohesion: 0.20
Nodes (9): angularCompilerOptions, strictTemplates, compilerOptions, experimentalDecorators, module, skipLibCheck, strict, target (+1 more)

### Community 40 - "5.2 المجموعة أ: إحالة القبول المركزي وتسجيل الطالب المستجد ودورة الوثائق"
Cohesion: 0.22
Nodes (9): 5.2 المجموعة أ: إحالة القبول المركزي وتسجيل الطالب المستجد ودورة الوثائق, `FR-001` — استيعاب بيانات إحالة القبول المركزي محلياً دون افتراض `API` خارجي, `FR-002` — إنشاء حساب وبدء طلب تسجيل الطالب المستجد, `FR-003` — قائمة التحقق الديناميكية للوثائق المطلوبة (`Document Checklist`), `FR-004` — رفع كل وثيقة على حدة في مساحة خاصة, `FR-005` — المراجعة الرقمية عبر طابور الموظف المقيد بالنطاق, `FR-006` — إرجاع الطلب بنواقص مفصلة بنداً ببند (`Itemized Missing Documents`), `FR-007` — إعادة رفع الوثائق الناقصة أو المصححة مع تتبع الإصدارات (`Resubmission`) (+1 more)

### Community 42 - "وثيقة المتطلبات والجهات الفاعلة — الحزمة S01 (بوابة الطالب والخدمات الأكاديمية الرقمية)"
Cohesion: 0.25
Nodes (8): 2.1 العمليات المشمولة داخل النطاق (`In-Scope`), 2.2 البنود المستبعدة صراحةً من النطاق (`Out-of-Scope`), 2. حدود النطاق (ما هو داخل النطاق وما هو خارجه), 3. المرجعية الأكاديمية والتنظيمية وضوابط القواعد, 7. سجل السياسات المعلّقة بانتظار تأكيد الكلية (`Pending-Policy Register`), 8. مصفوفة التتبع والتحقق من تغطية النطاق (`Traceability Matrix`), 9. معايير قبول الوثيقة والانتقال إلى المرحلة التالية, وثيقة المتطلبات والجهات الفاعلة — الحزمة S01 (بوابة الطالب والخدمات الأكاديمية الرقمية)

### Community 47 - "mongodb"
Cohesion: 0.33
Nodes (4): client, demoAccounts, uri, mongodb

### Community 49 - "DESIGN.md — University Academic Portal Design System"
Cohesion: 0.29
Nodes (6): Anti-patterns and exceptions, Components and flows, DESIGN.md — University Academic Portal Design System, Layout and typography, Semantic color roles, Tokens

### Community 50 - "5.11 المجموعة ي: الحوكمة، الطوابير، التدقيق، والبيئة التجريبية"
Cohesion: 0.29
Nodes (7): 5.11 المجموعة ي: الحوكمة، الطوابير، التدقيق، والبيئة التجريبية, `FR-041` — إدارة طوابير العمل وتوزيعها ومؤشرات التأخير للمخولين فقط, `FR-042` — استعراض سجلات التدقيق وتصدير تقارير الامتثال, `FR-043` — وسم البيانات والافتراضات التجريبية الاصطناعية ومنع التباسها بالرسمي, `FR-044` — تحديد المسؤوليات والصلاحيات من لوحة الإدارة, `FR-045` — التواصل بين الطالب وشؤون الطلاب داخل الطلب, `FR-046` — سجل الطلبات الموحّد

### Community 51 - "6. المتطلبات غير الوظيفية (`Non-Functional Requirements`)"
Cohesion: 0.29
Nodes (7): 6.1 دعم اللغة العربية (`RTL`) وإتاحة الوصول (`Accessibility`), 6.2 عزل الأدوار والصلاحيات والأمن (`Role Isolation & Authorization`), 6.3 خصوصية وأمن الملفات المرفوعة (`Private Uploads`), 6.4 تزامن المقعد الأخير، عدم التكرار، وإعادة المحاولة (`Last-Seat Concurrency & Retry`), 6.5 سجل التدقيق والنسخ الاحتياطي والاستعادة (`Audit & Restore`), 6.6 الأداء، الاعتمادية، الخصوصية، والجاهزية التوسعية, 6. المتطلبات غير الوظيفية (`Non-Functional Requirements`)

### Community 53 - "5.10 المجموعة ط: المراسلات الرسمية والإعلانات والأخبار والتعاميم"
Cohesion: 0.33
Nodes (6): 5.10 المجموعة ط: المراسلات الرسمية والإعلانات والأخبار والتعاميم, `FR-036` — المراسلة الرسمية بين المدرس والطالب, `FR-037` — المراسلة الرسمية بين المدرس والموظف المختص, `FR-038` — المنع القطعي للتراسل بين الطلاب (`Zero Student-to-Student Messaging`), `FR-039` — إعلانات المقررات, `FR-040` — الأخبار والتعاميم الرسمية للكلية

### Community 54 - "5. المتطلبات الوظيفية (`Functional Requirements`)"
Cohesion: 0.33
Nodes (6): 5.1 سلم الأولويات المعتمد, 5.3 المجموعة ب: الربط الآمن لسجل الطالب القائم مسبقاً وحساب الخريج, 5. المتطلبات الوظيفية (`Functional Requirements`), `FR-009` — تقديم طلب الربط الآمن بسجل الطالب الحالي القائم مسبقاً, `FR-010` — الحماية من الاستحواذ على السجلات والتحقق الموثق للربط, `FR-011` — انتقال الطالب إلى صفة الخريج وحصر خدمات بوابة الخريج

### Community 55 - "5.4 المجموعة ج: تسجيل المقررات والشعب، الأهلية، وتبديل الشعب"
Cohesion: 0.33
Nodes (6): 5.4 المجموعة ج: تسجيل المقررات والشعب، الأهلية، وتبديل الشعب, `FR-012` — عرض المقررات والشعب المتاحة وحالة السعة اللحظية, `FR-013` — التحقق الآلي من أهلية التسجيل والمتطلبات والتعارضات, `FR-014` — حجز وتأكيد تسجيل المقرر والشعبة مع حماية المقعد الأخير, `FR-015` — تبديل الشعب والسحب والإضافة الذري (`Atomic Swap / Add-Drop`), `FR-016` — إدارة الاستثناءات الأكاديمية والتجاوزات المقيدة

### Community 56 - "5.7 المجموعة و: الترفع، حمل المقررات، ورغبات اختصاص السنة الثالثة"
Cohesion: 0.33
Nodes (6): 5.7 المجموعة و: الترفع، حمل المقررات، ورغبات اختصاص السنة الثالثة, `FR-024` — محرك قواعد الترفع وحمل المقررات القابل للتهيئة الزمنية, `FR-025` — عرض حالة الترفع والمقررات المحمولة للطالب مع الشفافية التنظيمية, `FR-026` — التحقق من أهلية اختصاص السنة الثالثة وتقديم بطاقة الرغبات, `FR-027` — فرز رغبات اختصاص السنة الثالثة وفق أوزان المفاضلة وقواعد كسر التعادل, `FR-028` — إعلان نتيجة اختصاص السنة الثالثة وتحديث المسار والاعتراض عليها

### Community 58 - "5.6 المجموعة هـ: العلامات المنشورة وطلبات الاعتراض والتدقيق"
Cohesion: 0.40
Nodes (5): 5.6 المجموعة هـ: العلامات المنشورة وطلبات الاعتراض والتدقيق, `FR-020` — تجهيز العلامات واعتمادها الرسمي قبل النشر, `FR-021` — عرض العلامات المنشورة والسجل الأكاديمي, `FR-022` — تقديم طلب اعتراض (تظلم) على علامة منشورة, `FR-023` — معالجة طلب الاعتراض واعتماد النتيجة المحدّثة

### Community 59 - "5.9 المجموعة ح: مجموعات العمل للمقررات والوظائف/التكليفات"
Cohesion: 0.40
Nodes (5): 5.9 المجموعة ح: مجموعات العمل للمقررات والوظائف/التكليفات, `FR-032` — إنشاء مجموعات العمل وإدارة عضويتها, `FR-033` — نشر الوظائف والتكليفات التعليمية, `FR-034` — تسليم حلول الوظائف وإعادة التسليم قبل المهلة, `FR-035` — تقييم الوظائف وإرجاع الملاحظات والدرجات الجزئية

### Community 60 - "مخططات النظام"
Cohesion: 0.40
Nodes (5): القيد الإلكتروني وتسليم الأصول, تبديل شعبة ضمن معاملة واحدة, حدود التطبيقات, خريطة حالات الاستخدام, مخططات النظام

### Community 62 - "خطة العمل الداخلية لمشروع التخرج"
Cohesion: 0.40
Nodes (5): المرحلة الثانية — التحليل والتصميم قبل البرمجة, ترتيب التنفيذ بعد مراجعة التصميم, خطة العمل الداخلية لمشروع التخرج, دور المجلدات, طريقة الإسناد

### Community 63 - "تصميم وتشغيل MongoDB 9.0.9 المحلي"
Cohesion: 0.50
Nodes (3): التشغيل المحلي (Replica Set `rs0` للمعاملات متعددة الوثائق), تصميم وتشغيل MongoDB 9.0.9 المحلي, حسابات العرض التجريبية الاصطناعية (للتطوير المحلي فقط)

### Community 64 - "1. بطاقة الوثيقة والملخص التنفيذي"
Cohesion: 0.50
Nodes (4): 1.1 الغرض من الوثيقة, 1.2 الأولوية المرحلية (بوابة الطالب قبل ERP), 1.3 قاعدة حوكمة العرض التجريبي (عدم تقديم الافتراضات التجريبية كسياسات رسمية), 1. بطاقة الوثيقة والملخص التنفيذي

### Community 65 - "4. الجهات الفاعلة ومعرفاتها المستقرة ومصفوفة العزل"
Cohesion: 0.50
Nodes (4): 4.1 جدول الجهات الفاعلة المستقرة (`Actors Catalog`), 4.2 قواعد الفصل الحاسمة بين الأدوار المتقاربة, 4.3 مصفوفة الصلاحيات والعزل للمجالات الحساسة, 4. الجهات الفاعلة ومعرفاتها المستقرة ومصفوفة العزل

### Community 66 - "5.5 المجموعة د: الجداول الدراسية وجداول الامتحانات"
Cohesion: 0.50
Nodes (4): 5.5 المجموعة د: الجداول الدراسية وجداول الامتحانات, `FR-017` — عرض الجدول الدراسي الأسبوعي الشخصي للطالب والجدول التدريسي للمدرس, `FR-018` — نشر وعرض جداول الامتحانات والقاعات والتنبيهات, `FR-019` — كشف التعارضات في الجداول وإدارة الإصدارات

### Community 67 - "5.8 المجموعة ز: طلبات الوثائق والشهادات الرسمية"
Cohesion: 0.50
Nodes (4): 5.8 المجموعة ز: طلبات الوثائق والشهادات الرسمية, `FR-029` — تقديم طلبات الوثائق الرسمية حسب صفة المستخدم, `FR-030` — معالجة طلبات الوثائق عبر طابور الموظف والاعتماد النهائي, `FR-031` — تتبع حالة طلب الوثيقة وإتاحة التحميل الخاص أو إشعار الاستلام الورقي

### Community 68 - "الأساس الأكاديمي للنظام الجامعي"
Cohesion: 0.50
Nodes (4): الأساس الأكاديمي للنظام الجامعي, الوثائق التي تحسم المسائل المفتوحة, سجل القواعد والأدلة, مراجع تصميم قابلة للمقارنة

### Community 70 - "University Academic Portal"
Cohesion: 0.67
Nodes (3): University Academic Portal, التشغيل المحلي, التصميم والنشر

## Knowledge Gaps
- **304 isolated node(s):** `config`, `RuntimeConfig`, `CatalogPayload`, `OfferingsPayload`, `DigitalDocStatus` (+299 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 396 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `وثيقة المتطلبات والجهات الفاعلة — الحزمة S01 (بوابة الطالب والخدمات الأكاديمية الرقمية)` connect `وثيقة المتطلبات والجهات الفاعلة — الحزمة S01 (بوابة الطالب والخدمات الأكاديمية الرقمية)` to `6. المتطلبات غير الوظيفية (`Non-Functional Requirements`)`, `5. المتطلبات الوظيفية (`Functional Requirements`)`, `1. بطاقة الوثيقة والملخص التنفيذي`, `4. الجهات الفاعلة ومعرفاتها المستقرة ومصفوفة العزل`?**
  _High betweenness centrality (0.002) - this node is a cross-community bridge._
- **What connects `config`, `RuntimeConfig`, `CatalogPayload` to the rest of the system?**
  _304 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `courses.page.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1339031339031339 - nodes in this community are weakly interconnected._
- **Why does `5. المتطلبات الوظيفية (`Functional Requirements`)` connect `5. المتطلبات الوظيفية (`Functional Requirements`)` to `5.2 المجموعة أ: إحالة القبول المركزي وتسجيل الطالب المستجد ودورة الوثائق`, `5.11 المجموعة ي: الحوكمة، الطوابير، التدقيق، والبيئة التجريبية`, `5.10 المجموعة ط: المراسلات الرسمية والإعلانات والأخبار والتعاميم`, `5.4 المجموعة ج: تسجيل المقررات والشعب، الأهلية، وتبديل الشعب`, `5.7 المجموعة و: الترفع، حمل المقررات، ورغبات اختصاص السنة الثالثة`, `5.6 المجموعة هـ: العلامات المنشورة وطلبات الاعتراض والتدقيق`, `5.9 المجموعة ح: مجموعات العمل للمقررات والوظائف/التكليفات`, `5.5 المجموعة د: الجداول الدراسية وجداول الامتحانات`, `5.8 المجموعة ز: طلبات الوثائق والشهادات الرسمية`?**
  _High betweenness centrality (0.001) - this node is a cross-community bridge._
- **Should `BE/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05021173623714459 - nodes in this community are weakly interconnected._
- **Should `management/src/app/platform/auth.service.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13438735177865613 - nodes in this community are weakly interconnected._
- **Should `.getDb` be split into smaller, more focused modules?**
  _Cohesion score 0.08146705615060046 - nodes in this community are weakly interconnected._