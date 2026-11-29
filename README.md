# Backend — منصة مستقبل الأعمال

NestJS 10 + TypeORM + **MySQL 8**. التوثيق الكامل للـ endpoints في [`API.md`](./API.md)، وSwagger على `/docs`.

## التشغيل السريع

```bash
docker compose up -d        # MySQL على المنفذ 3306 (أو استخدم MySQL عندك وعدّل .env)
cp .env.example .env        # عدّل JWT_SECRET وبيانات قاعدة البيانات
npm install
npm run seed                # مستشارون وعيادات ومواعيد ورعاة + حسابات الموظفين
npm run start:dev           # http://localhost:4000/api  —  Swagger: /docs
```

حسابات الموظفين بعد الـ seed (كلمة المرور = `SEED_PASSWORD`): `admin@`, `manager@`, `clinics@`, `volunteer@`, `consultant@` + `businessfuture.local`.

> الجداول تُنشأ تلقائيًا عند `DB_SYNCHRONIZE=true` (للتطوير). في الإنتاج اجعلها `false` واستخدم migrations.

## الإيميل والواتساب
يعملان فورًا بوضع التجربة (يسجّلان في `notification_logs` بحالة `skipped`). أضف المفاتيح في `.env` فيبدآن الإرسال الفعلي دون تعديل الكود. التفاصيل في `API.md` (القسم 10).

## هيكل المشروع

```
src/
  common/         قواعد الفعالية (event-rules.ts)، القيم المسموحة (enums.ts)، أشكال الاستجابات (views.ts)
  entities/       جداول MySQL (كيان لكل جدول)
  auth/           JWT، الحارس العام، @Public / @Roles
  settings/       مكان الفعالية وموعد رسالة التأكيد
  notifications/  الإيميل والواتساب والقوالب وسجل الإرسال
  clinics/        العيادات والمستشارون وقائمة الانتظار
  appointments/   الحجز والإلغاء وحضور يوم الفعالية وشاشة المتابعة
  visitors/       التسجيل والتذاكر وتسجيل الدخول للفعالية
  booths/  sponsors/  stats/  scheduler/
  database/       الاتصال + seed.ts
```

## كيف أضيف أو أعدّل؟
- **قاعدة عمل** (عدد العيادات، مدة الموعد، أول موعد): `src/common/event-rules.ts`.
- **قيمة جديدة** (فئة، اهتمام، حالة): `src/common/enums.ts`.
- **حقل جديد في جدول**: عدّل الكيان في `src/entities` ثم الـ DTO والخدمة.
- **Endpoint جديد**: أضف دالة في الـ controller مع `@Roles(...)` (أو `@Public()`) و`@ApiOperation` ليظهر في Swagger.
- **وحدة جديدة**: مجلد جديد (module/controller/service) ثم أضفه إلى `app.module.ts`.

## ملاحظة
هذا الكود كُتب دون إمكانية تشغيله (بيئة بدون إنترنت)، لذا شغّل `npm run build` أولًا وأبلغني بأي خطأ ليُصلح فورًا.
