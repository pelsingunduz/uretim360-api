import { istanbulDayAndTime } from './notification-time';
import {
  Injectable,
  Logger,
  BeforeApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Company } from '../companies/entities/company.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { MailService } from '../mail/mail.service';
import { ReportsService } from '../reports/reports.service';
import { NotificationJob } from './entities/notification-job.entity';
import { NotificationPreference } from './entities/notification-preference.entity';
import { NotificationJobStatus as Status } from './enums/notification-job-status.enum';

@Injectable()
export class NotificationWorker
  implements OnModuleInit, BeforeApplicationShutdown
{
  private readonly logger = new Logger(NotificationWorker.name);
  private stopping = false;
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  constructor(
    private readonly db: DataSource,
    private readonly reports: ReportsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}
  // Uygulama açılınca 30 saniyede bir kuyruğu kontrol et; aynı süreçte turlar üst üste binmesin.
  onModuleInit() {
    if (this.config.get<string>('NOTIFICATION_WORKER_ENABLED') === 'false')
      return;
    this.timer = setInterval(() => {
      if (!this.stopping && !this.running)
        this.running = this.runOnce()
          .catch(() =>
            this.logger.error(
              'Bildirim kuyruğu işlenemedi; sonraki turda tekrar denenecek.',
            ),
          )
          .finally(() => {
            this.running = undefined;
          });
    }, 30000);
    this.timer.unref();
  }
  async beforeApplicationShutdown() {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }
  async runOnce() {
    await this.scheduleDue();
    for (let i = 0; i < 10 && !this.stopping; i++)
      if (!(await this.processOne())) break;
  }
  async scheduleDue(now = new Date()) {
    const { date, time } = istanbulDayAndTime(now);
    const preferences = await this.db
      .getRepository(NotificationPreference)
      .createQueryBuilder('preference')
      .innerJoin(
        User,
        'recipient',
        'recipient.id = preference.userId AND recipient.companyId = preference.companyId AND recipient.isActive = true',
      )
      .innerJoin(
        Company,
        'company',
        'company.id = preference.companyId AND company.isActive = true',
      )
      .leftJoin(
        NotificationJob,
        'job',
        'job.companyId = preference.companyId AND job.userId = preference.userId AND job.reportDate = :date',
        { date },
      )
      .where(
        'preference.dailyEmailEnabled = true AND preference.dailyEmailTime <= :time AND job.id IS NULL',
        { time },
      )
      .andWhere('recipient.role IN (:...roles)', {
        roles: [UserRole.COMPANY_ADMIN, UserRole.EMPLOYER],
      })
      .orderBy('preference.userId', 'ASC')
      .take(100)
      .getMany();
    for (const preference of preferences) {
      if (this.stopping) break;
      await this.db
        .createQueryBuilder()
        .insert()
        .into(NotificationJob)
        .values({
          companyId: preference.companyId,
          userId: preference.userId,
          reportDate: date,
        })
        .orIgnore()
        .execute();
    }
    return preferences.length;
  }
  // Kuyruktan bir işi geçici olarak üstlen. Kilitli işi atlamak, birden çok sunucunun
  // aynı işi aynı anda üstlenmesini önler. leaseUntil, yarım kalan işi yeniden alınabilir yapar.
  private async claim() {
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(NotificationJob);
      const job = await repo
        .createQueryBuilder('job')
        .addSelect(['job.reportSnapshot', 'job.claimToken'])
        .where(
          '(job.status = :pending AND job.nextAttemptAt <= CURRENT_TIMESTAMP) OR (job.status = :processing AND job.leaseUntil < CURRENT_TIMESTAMP)',
          { pending: Status.PENDING, processing: Status.PROCESSING },
        )
        .orderBy('job.nextAttemptAt', 'ASC')
        .addOrderBy('job.id', 'ASC')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getOne();
      if (!job) return null;
      if (job.attempts >= 3) {
        job.status = Status.FAILED;
        job.claimToken = null;
        job.leaseUntil = null;
        job.lastErrorCode = 'ATTEMPTS_EXHAUSTED';
        await repo.save(job);
        return { exhausted: true } as const;
      }
      job.status = Status.PROCESSING;
      job.claimToken = randomUUID();
      job.leaseUntil = new Date(Date.now() + 5 * 60000);
      job.attempts += 1;
      return { exhausted: false, job: await repo.save(job) } as const;
    });
  }
  private async recipient(job: NotificationJob) {
    const [user, company, preference] = await Promise.all([
      this.db.getRepository(User).findOneBy({
        id: job.userId,
        companyId: job.companyId,
        isActive: true,
      }),
      this.db
        .getRepository(Company)
        .findOneBy({ id: job.companyId, isActive: true }),
      this.db.getRepository(NotificationPreference).findOneBy({
        userId: job.userId,
        companyId: job.companyId,
        dailyEmailEnabled: true,
      }),
    ]);
    return user &&
      company &&
      preference &&
      [UserRole.COMPANY_ADMIN, UserRole.EMPLOYER].includes(user.role)
      ? user
      : null;
  }
  async processOne(): Promise<boolean> {
    const claimed = await this.claim();
    if (!claimed) return false;
    if (claimed.exhausted) return true;
    const job = claimed.job;
    const repo = this.db.getRepository(NotificationJob);
    const owned = {
      id: job.id,
      status: Status.PROCESSING,
      claimToken: job.claimToken!,
    };
    try {
      if (!(await this.recipient(job))) {
        await repo.update(owned, {
          status: Status.CANCELLED,
          claimToken: null,
          leaseUntil: null,
          lastErrorCode: 'RECIPIENT_UNAVAILABLE',
        });
        return true;
      }
      if (!job.reportSnapshot) {
        job.reportSnapshot = await this.reports.daily(
          job.companyId,
          job.reportDate,
        );
        const saved = await repo.update(owned, {
          reportSnapshot: job.reportSnapshot,
        });
        if (!saved.affected) return true;
      }
      // Göndermeden hemen önce hesap, şirket ve bildirim iznini yeniden kontrol et.
      // Adresi istekten değil, doğrulanan kullanıcı kaydından al.
      const recipient = await this.recipient(job);
      if (!recipient) {
        await repo.update(owned, {
          status: Status.CANCELLED,
          claimToken: null,
          leaseUntil: null,
          lastErrorCode: 'RECIPIENT_UNAVAILABLE',
        });
        return true;
      }
      await this.mail.sendDailyReport(
        recipient.email,
        job.reportSnapshot,
        job.id,
      );
      await repo.update(owned, {
        status: Status.SENT,
        sentAt: new Date(),
        claimToken: null,
        leaseUntil: null,
        lastErrorCode: null,
      });
    } catch {
      await repo.update(owned, {
        status: job.attempts >= 3 ? Status.FAILED : Status.PENDING,
        claimToken: null,
        leaseUntil: null,
        lastErrorCode: 'DELIVERY_FAILED',
        nextAttemptAt: new Date(
          Date.now() + (job.attempts === 1 ? 60000 : 300000),
        ),
      });
    }
    return true;
  }
}
