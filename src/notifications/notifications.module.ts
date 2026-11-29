import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { EmailProvider } from './providers/email.provider';
import { WhatsAppProvider } from './providers/whatsapp.provider';

/** عام: أي وحدة تستطيع حقن NotificationsService لإرسال رسالة */
@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, EmailProvider, WhatsAppProvider],
  exports: [NotificationsService],
})
export class NotificationsModule {}
