# توثيق الـ API — منصة مستقبل الأعمال

- **Base URL:** `http://localhost:4000/api`
- **Swagger التفاعلي:** `http://localhost:4000/docs` (يُولَّد تلقائيًا من الكود، ويُجرَّب منه كل endpoint)
- **الصيغة:** JSON، النصوص بالعربية (UTF-8).

## 1) المصادقة والأدوار

كل الـ endpoints محمية ما عدا الموسومة **عام**. أرسل الرمز في الترويسة:

```
Authorization: Bearer <accessToken>
```

| النوع | كيف يحصل على الرمز | مدة الرمز |
|---|---|---|
| زائر | يُرجَع من `POST /visitors/register` أو `POST /auth/visitor/login` | 30 يومًا |
| مشارك بوث (`exhibitor`) | يُرجَع من `POST /booths` أو `POST /auth/exhibitor/login` | 30 يومًا |
| موظف | `POST /auth/staff/login` | `JWT_EXPIRES_IN` (12 ساعة) |

**نوعا التسجيل منفصلان تمامًا:** الزائر (`visitor`) له تذكرته `BF26-xxxx` وبروفايله ويحجز العيادات. مشارك البوث (`exhibitor`) له تذكرته `BX26-xxxx` وبروفايله لمتابعة طلبه، ولا يملك صلاحية حجز العيادات (كل endpoints الحجز وقائمة الانتظار `visitor` فقط وتُرجع `403` للعارض). ولا يمكنه تقديم أكثر من طلب بوث واحد.

الأدوار: `super_admin` (يصل لكل شيء عدا endpoints الزائر)، `event_manager`، `clinic_manager`، `consultant`، `volunteer`، `visitor`.

مجموعات مستخدمة في الجداول أدناه (معرّفة في `src/auth/auth.types.ts`):

- **ADMINS** = super_admin, event_manager
- **CLINIC_MANAGERS** = ADMINS + clinic_manager
- **FIELD_STAFF** = CLINIC_MANAGERS + volunteer
- **ALL_STAFF** = FIELD_STAFF + consultant

### صيغة الأخطاء

```json
{ "statusCode": 400, "message": "الحد الأقصى للحجز عيادتان فقط", "error": "Bad Request" }
```

عند فشل التحقق من المدخلات تكون `message` مصفوفة نصوص. الرموز: `400` مدخلات/قاعدة عمل، `401` غير مسجَّل، `403` صلاحية، `404` غير موجود، `409` تعارض، `429` طلبات كثيرة.

---

## 2) Auth

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/auth/staff/login` | عام | دخول الموظفين |
| POST | `/auth/visitor/login` | عام | دخول الزائر بالبريد + رقم الواتساب |
| POST | `/auth/exhibitor/login` | عام | دخول مشارك البوث بالبريد + رقم الجوال المسجَّلين في طلبه |
| GET | `/auth/me` | أي مستخدم | بيانات الموظف الحالي (أو معرّف ودور الزائر/العارض) |

```http
POST /auth/staff/login
{ "email": "admin@businessfuture.local", "password": "Admin@12345" }
→ { "accessToken": "eyJ...", "staff": { "id": "...", "name": "مدير النظام", "email": "...", "role": "super_admin", "consultantId": null } }

POST /auth/visitor/login
{ "email": "a@example.com", "phone": "0501234567" }
→ { "accessToken": "eyJ...", "userId": "..." }
```

## 3) الزوار والتذاكر `/visitors`

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/visitors/register` | عام | تسجيل زائر + تذكرة + إرسال رسالة التأكيد |
| POST | `/visitors/confirm` | عام | تأكيد الحضور من رابط الرسالة `{ token }` |
| GET | `/visitors/me` | visitor | الملف والتذكرة والحجوزات وقوائم الانتظار |
| POST | `/visitors/me/confirm-attendance` | visitor | زر "أؤكد حضوري" |
| POST | `/visitors/me/send-ticket` | visitor | إرسال التذكرة إلى بريده → `{ email, sent }` |
| GET | `/visitors` | ALL_STAFF | كل الحاضرين مع التذاكر والحجوزات |
| GET | `/visitors/by-ticket/:ticketNumber` | FIELD_STAFF | البحث برقم التذكرة (محتوى QR) |
| POST | `/visitors/:id/check-in` | FIELD_STAFF | تسجيل الحضور عند الدخول (مسح التذكرة) |

```http
POST /visitors/register
{
  "name": "أحمد", "phone": "0501234567", "email": "a@example.com", "city": "جدة",
  "gender": "male",                       // male | female
  "category": "entrepreneur",             // investor | entrepreneur | owner | family | idea_owner | student
  "sector": "تقنية", "projectStage": "idea",   // اختياريان. idea | prototype | running | growth
  "interests": ["funding", "ai"],         // fear | first_step | learn_failure | funding | ai | networking
  "source": "linkedin",                   // اختياري
  "contactConsent": true,                 // الموافقات الثلاث إلزامية = true وإلا 400
  "photoConsent": true, "surveyConsent": false,
  "confirmAttendance": true               // "هل تؤكد حضورك؟"
}
→ 201 { "user": {...}, "ticket": { "ticketNumber": "BF26-0001", "qrValue": "BF26-0001", ... },
        "message": "...", "accessToken": "eyJ..." }
```

رقم التذكرة يُولَّد من المعرّف التسلسلي: `BF26-0001`. تكرار البريد → `409`.

## 4) العيادات والمستشارون

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/clinics` | عام | العيادات مع المستشار (بدون بريده/رقمه) والمواعيد والمقاعد |
| POST | `/clinics` | CLINIC_MANAGERS | إنشاء عيادة `{ name, description, consultantId, sessions?, icon? }` |
| PATCH | `/clinics/:id` | CLINIC_MANAGERS | تعديل الاسم/الوصف/المستشار |
| DELETE | `/clinics/:id` | CLINIC_MANAGERS | حذف عيادة بكل مواعيدها وحجوزاتها |
| POST | `/clinics/:id/toggle-booking` | CLINIC_MANAGERS | إيقاف/فتح الحجز → `{ bookingOpen }` |
| POST | `/clinics/slots/:slotId/toggle` | CLINIC_MANAGERS | إغلاق/فتح موعد → `{ status }` (فتح موعد شاغر يرقّي منتظرًا) |
| GET | `/consultants` | CLINIC_MANAGERS | المستشارون بكامل بياناتهم |
| POST | `/consultants` | CLINIC_MANAGERS | `{ name, specialty, bio, whatsapp, email }` |
| DELETE | `/consultants/:id` | CLINIC_MANAGERS | `409` إن كان مرتبطًا بعيادة |

## 5) الحجوزات `/appointments`

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/appointments` | visitor | حجز موعد `{ slotId, question }` |
| GET | `/appointments` | ALL_STAFF | كل الحجوزات (المستشار يرى عياداته فقط) |
| POST | `/appointments/:id/cancel` | visitor (صاحبه) / FIELD_STAFF | إلغاء → `{ promoted: "اسم" \| null }` |
| POST | `/appointments/:id/reschedule` | visitor (صاحبه) / FIELD_STAFF | `{ slotId }` موعد جديد في نفس العيادة |
| POST | `/appointments/:id/mark` | FIELD_STAFF | `{ status: "attended" \| "no_show" }` |
| POST | `/appointments/auto-cancel` | ADMINS | إلغاء حجوزات غير المؤكدين → `{ cancelled, promoted }` |
| GET | `/monitor/queues` | ALL_STAFF | شاشة متابعة العيادات |

**قواعد الحجز:** حد أقصى عيادتان للزائر، لا تكرار لنفس العيادة، السؤال إلزامي (≤ 200 حرف)، لا حجز في موعد مغلق أو محجوز أو عيادة موقوفة. الحجز يتم داخل transaction مع قفل الموعد فلا يُحجز موعد مرتين.

**`mark` مع `no_show`:** يُضاف أول منتظر **حضر فعلًا (سُجّل حضوره)** في آخر صف العيادة بموعد جديد بعد آخر موعد. الاستجابة:

```json
{ "promoted": "اسم من أُضيف" , "waitingNotArrived": 0 }
```

إن لم يُضَف أحد: `promoted: null` و`waitingNotArrived` = عدد المنتظرين الذين لم يصلوا بعد.

## 6) قائمة الانتظار `/waiting`

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/waiting` | ALL_STAFF | كل المنتظرين مع ترتيبهم |
| POST | `/waiting` | visitor | انضمام `{ clinicId, question }` (العيادة يجب أن تكون ممتلئة) |
| DELETE | `/waiting/:id` | visitor (صاحبه) / FIELD_STAFF | خروج من القائمة |
| POST | `/waiting/add-to-queue` | FIELD_STAFF | إضافة يدوية `{ clinicId, userId }` لمن حضر |

الترتيب: المؤكِّدون أولًا ثم الأقدم تسجيلًا. قبل الفعالية تُرقّى القائمة إلى الموعد الشاغر نفسه ويُبلَّغ المنتظر.

## 7) البوثات `/booths` (حساب مشارك البوث)

التسجيل كمشارك بوث ينشئ **الطلب + حساب العارض + تذكرته الخاصة**. الطلبات لا تظهر للزوار، وتراها الإدارة وصاحب الطلب فقط.

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/booths` | عام | تسجيل كمشارك بوث → `{ booth, ticket, message, accessToken }` |
| GET | `/booths/me` | exhibitor | بروفايل العارض: تفاصيل الطلب وحالته ورقم بوثه وتذكرته → `{ booth, ticket }` |
| POST | `/booths/me/send-ticket` | exhibitor | إرسال التذكرة إلى بريده → `{ email, sent }` |
| GET | `/booths` | ADMINS | كل الطلبات |
| PATCH | `/booths/:id/status` | ADMINS | `{ status, boothNumber? }` ويُبلَّغ المتقدم |
| GET | `/booths/check-in-list` | FIELD_STAFF | العارضون لشاشة الاستقبال (مختصر + رقم التذكرة) |
| POST | `/booths/:id/check-in` | FIELD_STAFF | تسجيل حضور العارض عند الدخول |

**الموافقات الأربع إلزامية** في `consents` (`commitment`, `brand_use`, `photo`, `contact`) وإلا يُرفض الطلب (`400`).

**بريد واحد لنوع واحد:** البريد المسجّل كزائر لا يصلح للتسجيل كمشارك بوث والعكس (`409`).

**طلب واحد فقط:** تكرار نفس البريد أو نفس رقم الجوال (بعد توحيد صيغته) يُرجع `409` برسالة "لديك طلب بوث مسجّل بالفعل". البريد فريد أيضًا على مستوى قاعدة البيانات.

الحالات: `submitted → under_review → needs_info / accepted / rejected → assigned`. الإشعار يُرسل عند `needs_info`, `accepted`, `rejected`, `assigned`، وعند التسجيل تُرسل رسالة استلام فيها التذكرة وQR.

```http
POST /auth/exhibitor/login
{ "email": "founder@example.com", "phone": "0501234567" }
→ { "accessToken": "eyJ..." }
```

## 7.1) رفع الصور `/uploads` (Cloudinary)

الصور تُرفع إلى Cloudinary عبر الـ backend، وفي قاعدة البيانات يُحفظ **رابط الصورة فقط**. كل endpoint يستقبل `multipart/form-data` بحقل واحد اسمه `file` (PNG/JPG/WebP، حتى 5MB) ويُرجع `{ "url": "https://res.cloudinary.com/...", "publicId": "..." }`.

| Method | المسار | الصلاحية | الاستخدام |
|---|---|---|---|
| POST | `/uploads/booth-image` | عام (محدود 12 طلب/دقيقة) | صور نموذج البوث، ثم تُرسل الروابط في `files` عند `POST /booths` |
| POST | `/uploads/sponsor-logo` | ADMINS | شعار راعٍ، ثم يُرسل الرابط في `logo` عند إضافة/تعديل الراعي |

```bash
curl -F "file=@logo.png" https://api.yourdomain.com/api/uploads/booth-image
```

المتغيرات في `.env`: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, و`CLOUDINARY_FOLDER` (اختياري، الافتراضي `business-future`). بدونها يُرجع الرفع `503` برسالة واضحة وبقية المنصة تعمل (الصور اختيارية). حقول `files` و`logo` ترفض أي رابط لا يبدأ بـ `https://res.cloudinary.com/`.

## 8) الرعاة `/sponsors`

| Method | المسار | الصلاحية |
|---|---|---|
| GET | `/sponsors` | عام |
| POST | `/sponsors` | ADMINS — `{ name, tier, logo?, link? }` (tier: diamond/gold/silver/bronze) |
| PUT | `/sponsors/:id` | ADMINS |
| DELETE | `/sponsors/:id` | ADMINS |

## 9) الإحصائيات والإعدادات

| Method | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/stats` | ALL_STAFF | أرقام لوحة التحكم |
| GET | `/settings/event` | عام | مكان الفعالية وإعداد رسالة التأكيد |
| PATCH | `/settings/event` | ADMINS | تعديل المكان وموعد رسالة التأكيد |
| GET | `/confirmation/status` | ADMINS | حالة رسالة التأكيد |
| POST | `/confirmation/send-requests` | ADMINS | إرسال رسائل تأكيد الحضور الآن |

```http
PATCH /settings/event
{ "venue": "فندق ... جدة", "confirmationTargetDate": "2026-12-25T00:00:00+03:00", "confirmationHoursBefore": 24, "confirmationWindowHours": 12 }
```

**جدولة التأكيد:** كل 5 دقائق يفحص النظام. عند `targetDate − hoursBefore` تُرسل رسالة "أكّد حضورك" لكل من لم يؤكد (فيها رابط `FRONTEND_URL/confirm?token=...`). بعد `windowHours` من الإرسال تُلغى حجوزات من لم يؤكد ويُرقّى المنتظرون. بدون `targetDate` لا يحدث شيء تلقائيًا.

---

## 10) الإيميل والواتساب (يعملان بدون مفاتيح)

كل الرسائل تمر عبر `NotificationsService` الذي **لا يرمي أخطاء أبدًا**، ويسجّل كل محاولة في الجدول `notification_logs` (القناة، المستلم، القالب، النص، الحالة، الخطأ).

| الحالة | المعنى |
|---|---|
| `skipped` | وضع التجربة: المفاتيح غير مضافة، لم يُرسل شيء لكن كل التدفقات تعمل |
| `sent` | أُرسلت فعليًا |
| `failed` | فشل الإرسال (يظهر السبب في `error`) ولا يوقف عملية التسجيل أو الحجز |

لا تحتاج تعديل أي كود: بمجرد وضع المتغيرات في `.env` وإعادة تشغيل الخادم يتحول **تلقائيًا** إلى الإرسال الفعلي.

### الإيميل (SMTP)

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false      # true للمنفذ 465
SMTP_USER=...
SMTP_PASS=...
MAIL_FROM="منصة مستقبل الأعمال <no-reply@yourdomain.com>"
```

تذكرة التسجيل تصل مع صورة QR مرفقة. أي مزود SMTP يعمل (Gmail App Password، SendGrid، Mailgun، Amazon SES، ...).

### واتساب (WhatsApp Business Cloud API)

```env
WHATSAPP_TOKEN=...                 # Permanent access token من Meta
WHATSAPP_PHONE_NUMBER_ID=...       # معرّف رقم الهاتف
WHATSAPP_API_VERSION=v21.0
WHATSAPP_DEFAULT_COUNTRY_CODE=966  # 0501234567 → 966501234567
WHATSAPP_TEMPLATE_LANG=ar
```

**مهم:** الرسائل التي تبدؤها المنصة (قبل أن يراسلك المستخدم) تتطلب **قوالب معتمدة من Meta**. أنشئ القوالب في WhatsApp Manager ثم ضع أسماءها في `.env`. إن تُرك اسم القالب فارغًا تُرسل الرسالة كنص عادي، وينجح ذلك فقط خلال 24 ساعة من آخر رسالة من المستخدم.

| متغير البيئة | متى يُرسل | متغيرات القالب بالترتيب |
|---|---|---|
| `WHATSAPP_TEMPLATE_REGISTRATION` | بعد التسجيل | `{{1}}` الاسم، `{{2}}` تاريخ الفعالية، `{{3}}` المكان |
| `WHATSAPP_TEMPLATE_CONFIRMATION_REQUEST` | طلب تأكيد الحضور | `{{1}}` الاسم، `{{2}}` رابط التأكيد |
| `WHATSAPP_TEMPLATE_PROMOTION` | ترقية من الانتظار | `{{1}}` الاسم، `{{2}}` العيادة، `{{3}}` الوقت |
| `WHATSAPP_TEMPLATE_BOOTH_REGISTRATION` | بعد تسجيل مشارك بوث | `{{1}}` اسم المؤسس، `{{2}}` اسم المشروع، `{{3}}` رقم التذكرة |
| `WHATSAPP_TEMPLATE_BOOTH_STATUS` | تغيّر حالة البوث | `{{1}}` اسم المشروع، `{{2}}` نص الحالة |

### Endpoints الإدارة (ADMINS)

| Method | المسار | الوصف |
|---|---|---|
| GET | `/notifications/status` | هل المفاتيح مضافة؟ `{ email: { configured, mode }, whatsapp: {...} }` (`mode`: `live` أو `dry-run`) |
| GET | `/notifications/logs?limit=50` | آخر الرسائل المسجّلة |
| POST | `/notifications/test` | `{ "channel": "email" \| "whatsapp", "to": "..." }` رسالة اختبار بعد إضافة المفاتيح |

### إضافة رسالة جديدة

1. أضف دالة المحتوى في `src/notifications/templates.ts` (وأضف مفتاحها إلى `TemplateKey`).
2. أضف دالة `sendXxx` في `notifications.service.ts` تستدعي `dispatch('email' | 'whatsapp', ...)`.
3. استدعها من الخدمة المناسبة بصيغة `void this.notifications.sendXxx(...)`.

---

## تحديثات: الحضور والتشبيك والتقييم

### جدول الحضور `attendance` (فريق العمل الميداني)
| Method | المسار | الوصف |
|---|---|---|
| GET | `/attendance` | جدول الحضور: كل من سُجّل حضوره مع الطريقة (qr/name/phone/email/manual) والوقت |
| GET | `/attendance/search?q=` | بحث بالاسم أو الجوال أو الإيميل أو رقم التذكرة (زوار وعارضون) مع `present` |
| POST | `/attendance/check-in` | `{kind: "visitor"\|"exhibitor", id, method}` تسجيل حضور (لا يكرر، يُرجع `alreadyPresent`) |
| POST | `/attendance/scan` | `{code}` مسح الباركود (رقم التذكرة) وتسجيل الحضور |

شاشة `GET /monitor/queues` تعتمد على هذا الجدول: `queue` (المحجوزون مع `arrived`)، و`current/next` من الحاضرين فقط، و`waiting[].arrived`.

### الحجز
- لا يمكن حجز موعدين متعارضين زمنيًا (الفرق أقل من مدة الجلسة + الانتقال = 12 دقيقة) في الحجز والنقل وترقية الانتظار.
- `POST /appointments/:id/reschedule`: الزائر داخل نفس العيادة، والموظفون (ومنهم المتطوعون) إلى أي عيادة.
- `GET /appointments/:id/details`: تفاصيل الحجز + بيانات الزائر + الحضور + بقية حجوزاته (المستشار لعياداته فقط).

### التشبيك
- حقول التسجيل: `networkingOptIn` و`linkedinUrl` (مطلوب عند الموافقة). `PATCH /visitors/me/networking` للتعديل.
- `GET /visitors/network`: قائمة من وافقوا (لأي مستخدم مسجّل دخوله).

### التقييم `feedback`
- `GET /feedback/status` و`POST /feedback` (زائر أو عارض). يُفتح من `FEEDBACK_OPENS_AT` (الافتراضي 25/12/2026 بتوقيت السعودية). `GET /feedback` للإدارة.

### أخرى
- رقم الجوال في تسجيل الزائر والبوث: 9 أرقام بالضبط. حقل `confirmAttendance` أُزيل من التسجيل.
- `PATCH /booths/:id/status` يقبل `note` (إلزامي مع `needs_info`) ويُرسل للمتقدم ويظهر في بروفايله (`adminNote`).
- المستشارون: `photoUrl` + `PATCH /consultants/:id` + `POST /uploads/consultant-photo`. المستشار لا يصل لـ `/stats` ولا `/visitors`، ويرى طوابير وانتظار عياداته فقط.
