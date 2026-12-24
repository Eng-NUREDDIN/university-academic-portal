# مخططات النظام

يعرض [الـERD المنطقي](02-domain-erd.md) العلاقات التفصيلية. توضح المخططات التالية الأدوار والمسارات عالية الأثر الواردة في [حالات الاستخدام](03-use-cases.md).

## خريطة حالات الاستخدام

```mermaid
flowchart LR
  Applicant["طالب مستجد"]
  Student["طالب حالي"]
  Graduate["خريج"]
  Teacher["مدرّس"]
  Officer["موظف مخوّل"]
  Approver["معتمد"]
  Admin["مسؤول صلاحيات"]
  subgraph SIS["المنصة الجامعية"]
    Admission(["UC-01–03 · القيد وتسليم الأصول"])
    Academic(["UC-04–12 · السجل والتسجيل والنتائج"])
    Requests(["UC-13–14 · الوثائق ومتابعة الطلب"])
    Groups(["UC-15–16 · مجموعات وتكليفات"])
    Messages(["UC-17–18 · المراسلات"])
    Announcements(["UC-19 · الأخبار والتعاميم"])
    Permissions(["UC-20 · التفويض والتدقيق"])
  end
  Applicant --- Admission
  Applicant --- Requests
  Student --- Academic
  Student --- Requests
  Student --- Groups
  Student --- Messages
  Student --- Announcements
  Graduate --- Requests
  Teacher --- Academic
  Teacher --- Groups
  Teacher --- Messages
  Teacher --- Announcements
  Officer --- Admission
  Officer --- Academic
  Officer --- Requests
  Officer --- Groups
  Officer --- Messages
  Officer --- Announcements
  Approver --- Admission
  Approver --- Academic
  Approver --- Requests
  Approver --- Announcements
  Admin --- Permissions
```

## القيد الإلكتروني وتسليم الأصول

```mermaid
stateDiagram-v2
  state "مسودة بعد الإحالة" as Draft
  state "المراجعة الرقمية" as Review
  state "مطلوب استكمال النواقص" as Missing
  state "بانتظار تسليم الأصول" as Paper
  state "بانتظار الاعتماد النهائي" as Approval
  state "قيد معتمد ومفعّل" as Active
  [*] --> Draft
  Draft --> Review: رفع النسخ وإرسال الطلب
  Review --> Missing: وثيقة ناقصة أو غير مطابقة
  Missing --> Review: إعادة الإرسال
  Review --> Paper: اكتمال التدقيق الرقمي
  Paper --> Paper: أصل ناقص أو غير مطابق
  Paper --> Approval: تسليم جميع الأصول المطلوبة ومطابقتها
  Approval --> Active: قرار صاحب الصلاحية
```

## تبديل شعبة ضمن معاملة واحدة

```mermaid
sequenceDiagram
  actor Student as الطالب
  participant API as خدمة التسجيل
  participant DB as MongoDB
  Student->>API: تأكيد طلب تبديل الشعبة
  API->>DB: بدء معاملة وإعادة التحقق من الشعبة والسعة
  alt المقعد البديل متاح والشروط مستوفاة
    API->>DB: نقل التسجيل وتحديث الإشغال
    DB-->>API: تثبيت المعاملة
    API-->>Student: إيصال بالشعبة الجديدة
  else الشعبة ممتلئة أو الطلب غير مؤهل
    API->>DB: التراجع عن المعاملة
    API-->>Student: سبب الرفض مع بقاء المقعد الحالي
  end
```

## حدود التطبيقات

```mermaid
flowchart LR
  Student["Angular · بوابة الطالب"]
  Management["Angular · واجهة الإدارة"]
  API["NestJS · وحدات أعمال مشتركة"]
  DB[("MongoDB")]
  Student -->|"REST / OpenAPI"| API
  Management -->|"REST / OpenAPI"| API
  API --> DB
```
