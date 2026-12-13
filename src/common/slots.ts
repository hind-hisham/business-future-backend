import { RULES } from './event-rules';

const STEP_MIN = RULES.slotDurationMin + RULES.transitionMin;

function format(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** أوقات مواعيد عيادة جديدة: ['19:00', '19:12', ...] */
export function generateSlotTimes(count: number): string[] {
  const [h, m] = RULES.firstSlot.split(':').map(Number);
  return Array.from({ length: count }, (_, i) => format(h * 60 + m + i * STEP_MIN));
}

/** وقت الموعد التالي بعد آخر موعد ("19:48" ← "20:00") */
export function nextSlotTime(last: string): string {
  const [h, m] = last.split(':').map(Number);
  return format(h * 60 + m + STEP_MIN);
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/**
 * هل يتعارض موعدان؟ الزائر لا يستطيع حضور عيادتين في نفس الوقت.
 * المواعيد المتتالية (الفرق = مدة الجلسة + وقت الانتقال) مسموحة، وأي تداخل أقل من ذلك يُعدّ تعارضًا.
 */
export function slotsConflict(a: string, b: string): boolean {
  return Math.abs(toMinutes(a) - toMinutes(b)) < STEP_MIN;
}
