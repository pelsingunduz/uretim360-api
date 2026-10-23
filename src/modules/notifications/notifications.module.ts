import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ReportsModule } from '../reports/reports.module';
import { MailModule } from '../mail/mail.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationWorker } from './notification-worker.service';
@Module({
  imports: [ConfigModule, ReportsModule, MailModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationWorker],
})
export class NotificationsModule {}
