import { AuthRole, StaffRole } from '../common/enums';

/** محتوى الـ JWT، ويُرفق بكل طلب مصادق في req.user */
export interface AuthUser {
  /** معرّف الموظف أو الزائر أو طلب البوث (للعارض) */
  sub: string;
  kind: 'staff' | 'visitor' | 'exhibitor';
  role: AuthRole;
  name?: string;
  /** لحساب المستشار فقط */
  consultantId?: string | null;
}

/** مجموعات أدوار جاهزة تُستخدم في @Roles(...) */
export const ADMINS: StaffRole[] = ['super_admin', 'event_manager'];
export const CLINIC_MANAGERS: StaffRole[] = [...ADMINS, 'clinic_manager'];
/** كل من يعمل يوم الفعالية أو يدير */
export const FIELD_STAFF: StaffRole[] = [...CLINIC_MANAGERS, 'volunteer'];
export const ALL_STAFF: StaffRole[] = [...FIELD_STAFF, 'consultant'];
