/**
 * بيانات أولية: مستشارون وعيادات ومواعيد ورعاة وحسابات الموظفين.
 * التشغيل: npm run seed   (آمن لإعادة التشغيل: لا يكرر ما هو موجود)
 */
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { StaffRole } from '../common/enums';
import { generateSlotTimes } from '../common/slots';
import { RULES } from '../common/event-rules';
import { Clinic, Consultant, Slot, Sponsor, StaffUser } from '../entities';

const CONSULTANTS = [
  { name: 'م. سارة العتيبي', specialty: 'ريادة الأعمال والتأسيس', bio: 'مؤسسة ومستشارة في بناء الشركات الناشئة.', whatsapp: '966500000001', email: 'sara@example.com' },
  { name: 'أ. خالد الغامدي', specialty: 'التمويل والاستثمار', bio: 'مستثمر ملاك ومستشار تمويل.', whatsapp: '966500000002', email: 'khaled@example.com' },
  { name: 'د. نوف الحربي', specialty: 'التسويق والمبيعات', bio: 'خبيرة نمو وتسويق رقمي.', whatsapp: '966500000003', email: 'nouf@example.com' },
  { name: 'م. فهد الزهراني', specialty: 'الذكاء الاصطناعي', bio: 'مهندس ذكاء اصطناعي ومستشار تحول رقمي.', whatsapp: '966500000004', email: 'fahad@example.com' },
  { name: 'أ. ريم القحطاني', specialty: 'الأمور القانونية', bio: 'محامية متخصصة في عقود الشركات الناشئة.', whatsapp: '966500000005', email: 'reem@example.com' },
  { name: 'أ. عمر باشراحيل', specialty: 'التشغيل وسلاسل الإمداد', bio: 'مدير عمليات بخبرة في التجارة الإلكترونية.', whatsapp: '966500000006', email: 'omar@example.com' },
];

const CLINICS = [
  { name: 'عيادة التأسيس', icon: '🚀', description: 'من الفكرة إلى أول خطوة عملية.', topics: ['اختيار الفكرة', 'النموذج التجاري', 'الخطوة الأولى'] },
  { name: 'عيادة التمويل', icon: '💰', description: 'مصادر التمويل وكيف تجهّز ملفك للمستثمر.', topics: ['الاستثمار', 'الدعم الحكومي', 'العرض للمستثمر'] },
  { name: 'عيادة التسويق', icon: '📣', description: 'الوصول للعملاء وبناء العلامة.', topics: ['العلامة التجارية', 'الإعلانات', 'المبيعات'] },
  { name: 'عيادة الذكاء الاصطناعي', icon: '🤖', description: 'كيف تستفيد من الذكاء الاصطناعي في مشروعك.', topics: ['الأتمتة', 'خدمة العملاء', 'الأدوات'] },
  { name: 'العيادة القانونية', icon: '⚖️', description: 'العقود والتراخيص وحماية الفكرة.', topics: ['العقود', 'التراخيص', 'الملكية الفكرية'] },
  { name: 'عيادة التشغيل', icon: '⚙️', description: 'تشغيل المشروع وسلاسل الإمداد.', topics: ['العمليات', 'الموردون', 'الجودة'] },
];

const SPONSORS = [
  { name: 'راعٍ ماسي', tier: 'diamond' as const },
  { name: 'راعٍ ذهبي 1', tier: 'gold' as const },
  { name: 'راعٍ ذهبي 2', tier: 'gold' as const },
  { name: 'راعٍ فضي 1', tier: 'silver' as const },
  { name: 'راعٍ فضي 2', tier: 'silver' as const },
  { name: 'راعٍ برونزي', tier: 'bronze' as const },
];

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const ds = app.get(DataSource);
  const password = app.get(ConfigService).get<string>('SEED_PASSWORD', 'ChangeMe123!');
  const consultants = ds.getRepository(Consultant);
  const clinics = ds.getRepository(Clinic);
  const slots = ds.getRepository(Slot);
  const sponsors = ds.getRepository(Sponsor);
  const staff = ds.getRepository(StaffUser);

  // المستشارون والعيادات
  const savedConsultants: Consultant[] = [];
  for (const c of CONSULTANTS) {
    savedConsultants.push((await consultants.findOne({ where: { email: c.email } })) ?? (await consultants.save(consultants.create(c))));
  }
  for (const [i, c] of CLINICS.entries()) {
    if (await clinics.findOne({ where: { name: c.name } })) continue;
    const clinic = await clinics.save(clinics.create({ ...c, consultantId: savedConsultants[i].id }));
    await slots.save(generateSlotTimes(RULES.defaultSessionsPerClinic).map((startTime) => slots.create({ clinicId: clinic.id, startTime, status: 'open' })));
  }

  // الرعاة (placeholders تُعدَّل من لوحة التحكم)
  if ((await sponsors.count()) === 0) await sponsors.save(SPONSORS.map((s) => sponsors.create(s)));

  // حسابات الموظفين
  const accounts: { email: string; name: string; role: StaffRole; consultantId?: string }[] = [
    { email: 'admin@businessfuture.local', name: 'مدير النظام', role: 'super_admin' },
    { email: 'manager@businessfuture.local', name: 'مدير الفعالية', role: 'event_manager' },
    { email: 'clinics@businessfuture.local', name: 'مسؤول العيادات', role: 'clinic_manager' },
    { email: 'volunteer@businessfuture.local', name: 'متطوع', role: 'volunteer' },
    { email: 'consultant@businessfuture.local', name: savedConsultants[0].name, role: 'consultant', consultantId: savedConsultants[0].id },
  ];
  const passwordHash = await bcrypt.hash(password, 10);
  for (const a of accounts) {
    if (await staff.findOne({ where: { email: a.email } })) continue;
    await staff.save(staff.create({ ...a, passwordHash, consultantId: a.consultantId ?? null, active: true }));
  }

  console.log('تمت تهيئة البيانات الأولية.\nحسابات الموظفين (كلمة المرور من SEED_PASSWORD):');
  accounts.forEach((a) => console.log(`  ${a.role.padEnd(15)} ${a.email}`));
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
