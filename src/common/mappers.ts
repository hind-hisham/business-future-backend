import { Ticket, Visitor } from '../entities';
import { TicketView, UserView } from './views';

export const toUserView = (v: Visitor): UserView => ({
  id: v.id,
  name: v.name,
  phone: v.phone,
  email: v.email,
  city: v.city,
  gender: v.gender,
  category: v.category,
  sector: v.sector ?? undefined,
  projectStage: v.projectStage ?? undefined,
  interests: v.interests,
  source: v.source ?? undefined,
  linkedinUrl: v.linkedinUrl ?? undefined,
  networkingOptIn: v.networkingOptIn,
  contactConsent: v.contactConsent,
  photoConsent: v.photoConsent,
  surveyConsent: v.surveyConsent,
  status: v.status,
});

export const toTicketView = (t: Ticket): TicketView => ({
  id: String(t.id),
  userId: t.userId ?? t.boothId ?? '',
  kind: t.boothId ? 'exhibitor' : 'visitor',
  ticketNumber: t.ticketNumber,
  qrValue: t.qrValue,
  attendance: t.attendance,
});
