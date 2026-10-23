import { istanbulDayAndTime } from './notification-time';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Company } from '../companies/entities/company.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { NotificationJob } from './entities/notification-job.entity';
import { NotificationPreference } from './entities/notification-preference.entity';
import { NotificationJobStatus as Status } from './enums/notification-job-status.enum';
import {
  ListNotificationJobsDto,
  UpdateNotificationPreferenceDto,
} from './dto/notification.dto';
export function notificationResponse(job: NotificationJob) {
  return {
    id: job.id,
    reportDate: job.reportDate,
    status: job.status,
    attempts: job.attempts,
    nextAttemptAt: job.nextAttemptAt.toISOString(),
    lastErrorCode: job.lastErrorCode,
    sentAt: job.sentAt?.toISOString() ?? null,
    createdAt: job.createdAt.toISOString(),
  };
}
@Injectable()
export class NotificationsService {
  constructor(private readonly db: DataSource) {}
  async preferences(companyId: number, userId: number) {
    const row = await this.db
      .getRepository(NotificationPreference)
      .findOneBy({ companyId, userId });
    return {
      dailyEmailEnabled: row?.dailyEmailEnabled ?? false,
      dailyEmailTime: row?.dailyEmailTime ?? '18:00',
      timeZone: 'Europe/Istanbul',
    };
  }
  async updatePreferences(
    companyId: number,
    userId: number,
    dto: UpdateNotificationPreferenceDto,
  ) {
    if (!Object.values(dto).some((v) => v !== undefined))
      throw new BadRequestException('Değiştirilecek tercih yok.');
    await this.db.transaction(async (manager) => {
      await this.lockUser(manager, companyId, userId, true);
      const repo = manager.getRepository(NotificationPreference);
      const row =
        (await repo.findOneBy({ companyId, userId })) ??
        repo.create({ companyId, userId });
      if (dto.dailyEmailEnabled !== undefined)
        row.dailyEmailEnabled = dto.dailyEmailEnabled;
      if (dto.dailyEmailTime !== undefined)
        row.dailyEmailTime = dto.dailyEmailTime;
      await repo.save(row);
      if (dto.dailyEmailEnabled === false)
        await manager
          .getRepository(NotificationJob)
          .update(
            { companyId, userId, status: Status.PENDING },
            { status: Status.CANCELLED, lastErrorCode: 'PREFERENCES_DISABLED' },
          );
    });
    return this.preferences(companyId, userId);
  }
  async enqueue(companyId: number, userId: number, date: string) {
    const today = istanbulDayAndTime().date;
    const days =
      (Date.parse(today + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) /
      86400000;
    if (!Number.isFinite(days) || days < 0 || days > 365)
      throw new BadRequestException(
        'E-posta raporu bugün veya son 365 gün için istenebilir.',
      );
    return this.db.transaction(async (manager) => {
      await this.lockUser(manager, companyId, userId, false);
      const enabled = await manager
        .getRepository(NotificationPreference)
        .findOne({
          where: { companyId, userId, dailyEmailEnabled: true },
          lock: { mode: 'pessimistic_read' },
        });
      if (!enabled)
        throw new ConflictException('Önce günlük e-posta tercihini açın.');
      await manager
        .createQueryBuilder()
        .insert()
        .into(NotificationJob)
        .values({ companyId, userId, reportDate: date })
        .orIgnore()
        .execute();
      return notificationResponse(
        await manager
          .getRepository(NotificationJob)
          .findOneByOrFail({ companyId, userId, reportDate: date }),
      );
    });
  }
  async list(
    companyId: number,
    userId: number,
    query: ListNotificationJobsDto,
  ) {
    const [items, total] = await this.db
      .getRepository(NotificationJob)
      .findAndCount({
        where: {
          companyId,
          userId,
          ...(query.status ? { status: query.status } : {}),
        },
        order: { id: 'DESC' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      });
    return {
      items: items.map(notificationResponse),
      total,
      page: query.page,
      limit: query.limit,
    };
  }
  async retry(companyId: number, userId: number, id: number) {
    return this.db.transaction(async (manager) => {
      await this.lockUser(manager, companyId, userId, false);
      const preference = await manager
        .getRepository(NotificationPreference)
        .findOne({
          where: { companyId, userId, dailyEmailEnabled: true },
          lock: { mode: 'pessimistic_read' },
        });
      if (!preference)
        throw new ConflictException('Günlük e-posta tercihi kapalı.');
      const repo = manager.getRepository(NotificationJob);
      const job = await repo.findOne({
        where: { id, companyId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!job) throw new NotFoundException('Gönderim bulunamadı.');
      if (![Status.FAILED, Status.CANCELLED].includes(job.status))
        throw new ConflictException(
          'Yalnızca başarısız veya iptal edilmiş gönderimler tekrar denenebilir.',
        );
      job.status = Status.PENDING;
      job.attempts = 0;
      job.lastErrorCode = null;
      job.nextAttemptAt = new Date();
      return notificationResponse(await repo.save(job));
    });
  }
  private async lockUser(
    manager: EntityManager,
    companyId: number,
    userId: number,
    write: boolean,
  ) {
    const company = await manager
      .getRepository(Company)
      .findOne({
        where: { id: companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
    if (!company) throw new ForbiddenException('Aktif şirket gerekli.');
    const user = await manager
      .getRepository(User)
      .findOne({
        where: { id: userId, companyId, isActive: true },
        lock: { mode: write ? 'pessimistic_write' : 'pessimistic_read' },
      });
    if (
      !user ||
      ![UserRole.COMPANY_ADMIN, UserRole.EMPLOYER].includes(user.role)
    )
      throw new ForbiddenException('Aktif şirket kullanıcısı gerekli.');
  }
}
