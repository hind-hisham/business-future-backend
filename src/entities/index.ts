import { Appointment } from './appointment.entity';
import { BoothApplication } from './booth-application.entity';
import { Clinic } from './clinic.entity';
import { Consultant } from './consultant.entity';
import { NotificationLog } from './notification-log.entity';
import { Setting } from './setting.entity';
import { Slot } from './slot.entity';
import { Sponsor } from './sponsor.entity';
import { StaffUser } from './staff-user.entity';
import { Ticket } from './ticket.entity';
import { Visitor } from './visitor.entity';
import { WaitingEntry } from './waiting-entry.entity';

export {
  Appointment, BoothApplication, Clinic, Consultant, NotificationLog, Setting, Slot, Sponsor, StaffUser, Ticket, Visitor, WaitingEntry,
};

/** كل الكيانات. أي كيان جديد يُضاف هنا فيُسجَّل تلقائيًا في كل الوحدات */
export const ALL_ENTITIES = [
  Appointment, BoothApplication, Clinic, Consultant, NotificationLog, Setting, Slot, Sponsor, StaffUser, Ticket, Visitor, WaitingEntry,
];
