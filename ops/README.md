# البيئات والنشر

يحتوي `BE` على قوالب `.env.dev.example` و`.env.stage.example` و`.env.production.example`. تُنسخ إلى أسماء البيئات بلا لاحقة `.example` عند العمل محلياً. Git يتجاهل ملفات القيم الفعلية، وتحقن الاستضافة المتغيرات من مخزن أسرارها عند النشر. تختلف قواعد البيانات وحسابات الوصول بين البيئات.

تملك كل واجهة Angular إعدادات JavaScript عامة منفصلة للتطوير والمرحلة التجريبية والإنتاج. يوجّه الإعداد المحلي إلى الخادم المحلي. المسار النسبي `/api/v1` في Stage وProduction يفترض توجيهاً من الاستضافة، أو يُستبدل بعنوان HTTPS عام للخادم عند اختيار مزود منفصل. قيم Angular تُضمّن في ملفات يصل إليها المتصفح.

## مسار عرض مجاني مقترح

- **الواجهتان:** Firebase Hosting للملفات الثابتة، ويمكن نشر كل واجهة في موقع مستقل مع إعادة توجيه روابط Angular إلى `index.html`.
- **الخادم:** Render Free مرشح للعرض، مع فترة إقلاع بعد الخمول ونظام ملفات مؤقت. التكامل عبر Cloud Run يتطلب حساب فوترة، حتى عند الاستفادة من حصة مجانية. [Render Free](https://render.com/docs/free)
- **البيانات:** Atlas Free مرشح للعرض إذا كانت خصائص MongoDB 8.0 كافية. الوثائق الحالية للخطة المجانية تذكر 8.0، لذلك يُراجع توافقها مع الخط الأساس MongoDB 9 قبل ربط النظام. بيئة الاختبار التي تفحص المعاملات متعددة الوثائق تحتاج MongoDB يدعمها. [حدود Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)

يحدد `firebase.json` مجلدي البناء وإعادة كتابة روابط Angular. يلزم ربط هدفي `student` و`management` بموقعي Hosting فعليين قبل النشر. إذا كان NestJS على مزوّد منفصل، يضبط عنوانه العام في إعداد Angular ويُضاف أصل كل واجهة إلى `CORS_ORIGINS` في الخادم قبل تشغيل أول خدمة تتصل بالـAPI.

لم تُنشأ موارد استضافة من هذا المستودع. [Firebase Hosting](https://firebase.google.com/products/hosting) · [Firebase مع Cloud Run](https://firebase.google.com/docs/hosting/cloud-run)
