// القيم المسموحة لكل حقل. تُستخدم في التحقق (DTO) وفي الأنواع. أضف قيمة هنا فتُقبل في كل مكان.

export const GENDERS = ['male', 'female'] as const;
export type Gender = (typeof GENDERS)[number];

export const CATEGORIES = ['investor', 'entrepreneur', 'owner', 'family', 'idea_owner', 'student'] as const;
export type Category = (typeof CATEGORIES)[number];

export const INTERESTS = ['fear', 'first_step', 'learn_failure', 'funding', 'ai', 'networking'] as const;
export type Interest = (typeof INTERESTS)[number];

export const PROJECT_STAGES = ['idea', 'prototype', 'running', 'growth'] as const;
export type ProjectStage = (typeof PROJECT_STAGES)[number];

export const USER_STATUSES = ['registered', 'confirmed', 'attended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const SLOT_STATUSES = ['open', 'closed'] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export const APPOINTMENT_STATUSES = ['booked', 'attended', 'no_show', 'cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
/** الحجز الفعّال = محجوز أو حضر (الملغي وعدم الحضور لا يحتسبان) */
export const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = ['booked', 'attended'];

export const BOOTH_STATUSES = ['submitted', 'under_review', 'needs_info', 'accepted', 'rejected', 'assigned'] as const;
export type BoothStatus = (typeof BOOTH_STATUSES)[number];

export const BOOTH_TYPES = ['company', 'family'] as const;
export type BoothType = (typeof BOOTH_TYPES)[number];

export const COMPANY_SIZES = ['1-3', '4-6', '7-10', '11+'] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];

export const SPONSOR_TIERS = ['diamond', 'gold', 'silver', 'bronze'] as const;
export type SponsorTier = (typeof SPONSOR_TIERS)[number];

/** موافقات طلب البوث: كلها إلزامية */
export const BOOTH_CONSENT_KEYS = ['commitment', 'brand_use', 'photo', 'contact'] as const;

/** روابط الصور المقبولة (Cloudinary فقط) */
export const CLOUDINARY_URL_RE = /^https:\/\/res\.cloudinary\.com\//;

export const STAFF_ROLES = ['super_admin', 'event_manager', 'clinic_manager', 'consultant', 'volunteer'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
/** دور المستخدم في الـ JWT: موظف أو زائر */
/** visitor = زائر (يحجز العيادات)، exhibitor = مشارك بوث (يتابع بوثه فقط) */
export type AuthRole = StaffRole | 'visitor' | 'exhibitor';

/** رابط LinkedIn لحساب شخصي أو صفحة شركة */
export const LINKEDIN_URL_RE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/(in|company)\/[A-Za-z0-9\-_%.]+\/?(\?.*)?$/i;
