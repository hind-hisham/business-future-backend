// أشكال الاستجابات (View types). تطابق أنواع الواجهة في frontend/src/lib/types.ts تمامًا.
import { AppointmentStatus, Category, Gender, Interest, ProjectStage, SlotStatus, UserStatus } from './enums';

export interface UserView {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  gender: Gender;
  category: Category;
  sector?: string;
  projectStage?: ProjectStage;
  interests: Interest[];
  source?: string;
  linkedinUrl?: string;
  networkingOptIn: boolean;
  contactConsent: boolean;
  photoConsent: boolean;
  surveyConsent: boolean;
  status: UserStatus;
}

export interface TicketView {
  id: string;
  /** صاحب التذكرة: معرّف الزائر، أو معرّف طلب البوث للعارض */
  userId: string;
  kind: 'visitor' | 'exhibitor';
  ticketNumber: string;
  qrValue: string;
  attendance: 'pending' | 'attended' | 'no_show';
}

export interface ConsultantView {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  whatsapp: string;
  email: string;
  photoUrl?: string | null;
}

/** بيانات المستشار العامة (بدون بريده ورقمه) كما تظهر للزوار داخل العيادة */
export type ConsultantPublicView = Omit<ConsultantView, 'whatsapp' | 'email'>;

export interface SlotView {
  id: string;
  clinicId: string;
  startTime: string;
  status: SlotStatus;
  taken: boolean;
}

export interface ClinicView {
  id: string;
  name: string;
  icon: string;
  description: string;
  topics: string[];
  consultantId: string;
  bookingOpen: boolean;
  consultant: ConsultantPublicView;
  slots: SlotView[];
  totalSeats: number;
  seatsLeft: number;
  waitingCount: number;
  isFull: boolean;
}

export interface AppointmentView {
  id: string;
  userId: string;
  clinicId: string;
  slotId: string;
  question: string;
  status: AppointmentStatus;
  createdAt: string;
  userName: string;
  userStatus: UserStatus;
  clinicName: string;
  clinicIcon: string;
  consultantId: string;
  consultantName: string;
  time: string;
}

/** حجز في طابور العيادة مع حالة الحضور من جدول الحضور */
export interface QueueEntryView extends AppointmentView {
  /** true = سُجّل حضوره في جدول الحضور */
  arrived: boolean;
}

export interface WaitingView {
  id: string;
  userId: string;
  clinicId: string;
  question: string;
  createdAt: string;
  userName: string;
  userStatus: UserStatus;
  clinicName: string;
  position: number;
}

export interface MyDataView {
  user: UserView;
  ticket: TicketView;
  appointments: AppointmentView[];
  waiting: WaitingView[];
}

export interface AttendeeView extends UserView {
  ticketNumber: string;
  attendance: TicketView['attendance'];
  bookings: { clinicName: string; time: string; status: AppointmentStatus }[];
}

export interface ClinicQueueView {
  clinicId: string;
  clinicName: string;
  icon: string;
  consultantName: string;
  /** الآن/التالي من الحاضرين فقط (حسب جدول الحضور) */
  current?: QueueEntryView;
  next?: QueueEntryView;
  /** كل الحجوزات المتبقية (لم تُسجَّل حالتها) مع علامة الحضور */
  queue: QueueEntryView[];
  present: number;
  absent: number;
  remaining: number;
  waitingCount: number;
  waiting: { id: string; userId: string; name: string; question: string; arrived: boolean }[];
  attended: number;
  noShow: number;
}

export interface StatsView {
  registered: number;
  confirmed: number;
  attended: number;
  appointments: number;
  waiting: number;
  boothRequests: number;
  boothsAccepted: number;
  clinics: number;
  expectedAttendanceRate: number;
  noShows: number;
  byClinic: { id: string; name: string; icon: string; total: number; booked: number; waiting: number }[];
  byCategory: { category: Category; count: number }[];
}

export interface NetworkMemberView {
  id: string;
  name: string;
  category: Category;
  sector?: string;
  city: string;
  linkedinUrl: string;
}

export interface BookingDetailsView {
  appointment: AppointmentView;
  visitor: UserView;
  ticket: TicketView | null;
  attendance: { present: boolean; checkedInAt?: string; method?: string };
  otherBookings: AppointmentView[];
  waiting: WaitingView[];
}
