import { ConfigService } from '@nestjs/config';
import { NotificationsModule } from '../src/modules/notifications/notifications.module';
import { NotificationWorker } from '../src/modules/notifications/notification-worker.service';
import { NotificationJob } from '../src/modules/notifications/entities/notification-job.entity';
import { NotificationJobStatus as Status } from '../src/modules/notifications/enums/notification-job-status.enum';
import { NotificationPreference } from '../src/modules/notifications/entities/notification-preference.entity';
import { MailService } from '../src/modules/mail/mail.service';
import { ReportsService } from '../src/modules/reports/reports.service';
import { istanbulDayAndTime } from '../src/modules/notifications/notification-time';
import { ReportsModule } from '../src/modules/reports/reports.module';
import { ProductionModule } from '../src/modules/production/production.module';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { databaseConfig } from '../src/database/database.config';
import { hashPassword } from '../src/common/security/password';
import { AuthModule } from '../src/modules/auth/auth.module';
import { Company } from '../src/modules/companies/entities/company.entity';
import { User } from '../src/modules/users/entities/user.entity';
import { UserRole } from '../src/modules/users/enums/user-role.enum';
import { ProductionLinesModule } from '../src/modules/production-lines/production-lines.module';
import { WorkersModule } from '../src/modules/workers/workers.module';
import { OperationsModule } from '../src/modules/operations/operations.module';
import { TimeSlotsModule } from '../src/modules/time-slots/time-slots.module';
import { ProductsModule } from '../src/modules/products/products.module';

const integration = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;
integration('Report notifications with PostgreSQL', () => {
  let app: INestApplication;
  let db: DataSource;
  let control: DataSource;
  let companyA: Company;
  let companyB: Company;
  let adminA: string;
  let adminB: string;
  let employer: string;
  let system: string;
  const schema = `notifications_test_${randomUUID().replaceAll('-', '')}`;
  const password = 'Definitions-test-password-123!';
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = (email: string) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

  let worker: NotificationWorker;
  let adminId: number;
  const sendDailyReport = jest
    .fn<Promise<void>, unknown[]>()
    .mockResolvedValue(undefined);
  const preferenceRoute = '/company/notifications/preferences';
  const queueRoute = '/company/notifications/daily-email';
  const jobsRoute = '/company/notifications/jobs';
  const today = istanbulDayAndTime().date;
  const day = (offset: number) =>
    new Date(Date.parse(today + 'T00:00:00Z') - offset * 86400000)
      .toISOString()
      .slice(0, 10);
  const preferences = (body: object, token = adminA) =>
    request(app.getHttpServer())
      .patch(preferenceRoute)
      .set(auth(token))
      .send(body);
  const enqueue = (date: string, token = adminA) =>
    request(app.getHttpServer())
      .post(queueRoute)
      .set(auth(token))
      .send({ date });
  const retry = (id: number, token = adminA) =>
    request(app.getHttpServer())
      .post(`${jobsRoute}/${id}/retry`)
      .set(auth(token));
  beforeAll(async () => {
    const options = databaseConfig((name) => process.env[name]);
    control = new DataSource({ ...options, entities: [], migrations: [] });
    await control.initialize();
    await control.query(`CREATE SCHEMA "${schema}"`);
    const module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...options,
          schema,
          synchronize: true,
          migrations: [],
          extra: { options: `-c search_path=${schema},public` },
        }),
        AuthModule,
        ProductionModule,
        ReportsModule,
        NotificationsModule,
        ProductionLinesModule,
        WorkersModule,
        OperationsModule,
        TimeSlotsModule,
        ProductsModule,
      ],
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: (name: string) =>
          name === 'NOTIFICATION_WORKER_ENABLED' ? 'false' : process.env[name],
      })
      .overrideProvider(MailService)
      .useValue({ sendDailyReport, sendPasswordReset: jest.fn() })
      .compile();
    db = module.get(DataSource);
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    const companies = db.getRepository(Company);
    companyA = await companies.save(
      companies.create({ name: 'Definitions A' }),
    );
    companyB = await companies.save(
      companies.create({ name: 'Definitions B' }),
    );
    const users = db.getRepository(User);
    const passwordHash = await hashPassword(password);
    for (const [email, role, companyId] of [
      ['admin-a@definitions.example', UserRole.COMPANY_ADMIN, companyA.id],
      ['admin-b@definitions.example', UserRole.COMPANY_ADMIN, companyB.id],
      ['worker@definitions.example', UserRole.EMPLOYER, companyA.id],
      ['system@definitions.example', UserRole.SYSTEM_ADMIN, null],
    ] as const) {
      await users.save(
        users.create({ email, role, companyId, name: 'Test', passwordHash }),
      );
    }
    adminA = (await login('admin-a@definitions.example').expect(200)).body
      .accessToken;
    adminB = (await login('admin-b@definitions.example').expect(200)).body
      .accessToken;
    employer = (await login('worker@definitions.example').expect(200)).body
      .accessToken;
    system = (await login('system@definitions.example').expect(200)).body
      .accessToken;
    worker = module.get(NotificationWorker);
    adminId = (
      await users.findOneByOrFail({ email: 'admin-a@definitions.example' })
    ).id;
  }, 30000);

  afterAll(async () => {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    if (control?.isInitialized) {
      try {
        await control.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await control.destroy();
      }
    }
  });

  it('defaults to opt-out, validates preferences and rejects arbitrary recipients or tenant overrides', async () => {
    await request(app.getHttpServer()).get(preferenceRoute).expect(401);
    await request(app.getHttpServer())
      .get(preferenceRoute)
      .set(auth(system))
      .expect(403);
    const result = await request(app.getHttpServer())
      .get(preferenceRoute)
      .set(auth(adminA))
      .expect(200);
    expect(result.body).toEqual({
      dailyEmailEnabled: false,
      dailyEmailTime: '18:00',
      timeZone: 'Europe/Istanbul',
    });
    await enqueue(day(1)).expect(409);
    for (const body of [
      {},
      { dailyEmailEnabled: null },
      { dailyEmailEnabled: 'true' },
      { dailyEmailTime: '25:00' },
      { dailyEmailEnabled: true, companyId: companyB.id },
      { email: 'someone@example.com' },
    ])
      await preferences(body).expect(400);
    await preferences({
      dailyEmailEnabled: true,
      dailyEmailTime: '23:59',
    }).expect(200);
    await request(app.getHttpServer())
      .post(queueRoute)
      .set(auth(adminA))
      .send({ date: day(1), to: 'someone@example.com' })
      .expect(400);
    await enqueue('9999-01-01').expect(400);
  });

  it('deduplicates concurrent requests and claims, and isolates job history to its recipient', async () => {
    const responses = await Promise.all([
      enqueue(day(1)),
      enqueue(day(1)),
      enqueue(day(1)),
    ]);
    expect(responses.map((r) => r.status)).toEqual([202, 202, 202]);
    const id = responses[0].body.id;
    expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
    sendDailyReport.mockClear();
    await Promise.all([worker.processOne(), worker.processOne()]);
    expect(sendDailyReport).toHaveBeenCalledTimes(1);
    expect(sendDailyReport.mock.calls[0][0]).toBe(
      'admin-a@definitions.example',
    );
    const job = await db.getRepository(NotificationJob).findOneByOrFail({ id });
    expect(job.status).toBe(Status.SENT);
    expect(job.attempts).toBe(1);
    expect((await enqueue(day(1)).expect(202)).body.status).toBe('sent');
    await retry(id).expect(409);
    for (const token of [employer, adminB]) {
      await preferences(
        { dailyEmailEnabled: true, dailyEmailTime: '23:59' },
        token,
      ).expect(200);
      expect(
        (
          await request(app.getHttpServer())
            .get(jobsRoute)
            .set(auth(token))
            .expect(200)
        ).body.total,
      ).toBe(0);
      await retry(id, token).expect(404);
    }
    await request(app.getHttpServer())
      .get(jobsRoute)
      .set(auth(adminA))
      .query({ userId: adminId })
      .expect(400);
  });

  it('retries transient failures three times with a stable report snapshot and permits explicit recovery', async () => {
    const id = (await enqueue(day(2)).expect(202)).body.id;
    sendDailyReport.mockRejectedValue(new Error('SMTP unavailable'));
    const reports = app.get(ReportsService);
    const summarySpy = jest.spyOn(reports, 'daily');
    for (let attempt = 1; attempt <= 3; attempt++) {
      await db
        .getRepository(NotificationJob)
        .update({ id }, { nextAttemptAt: new Date(Date.now() - 1000) });
      await worker.processOne();
      const job = await db
        .getRepository(NotificationJob)
        .findOneByOrFail({ id });
      expect(job.attempts).toBe(attempt);
      expect(job.status).toBe(attempt === 3 ? Status.FAILED : Status.PENDING);
      expect(job.lastErrorCode).toBe('DELIVERY_FAILED');
    }
    expect(summarySpy).toHaveBeenCalledTimes(1);
    summarySpy.mockRestore();
    sendDailyReport.mockResolvedValue(undefined);
    await retry(id).expect(202);
    await worker.processOne();
    expect(
      (await db.getRepository(NotificationJob).findOneByOrFail({ id })).status,
    ).toBe(Status.SENT);
  });

  it('cancels opt-outs and inactive accounts, and recovers expired worker leases', async () => {
    const pending = (await enqueue(day(3)).expect(202)).body.id;
    await preferences({ dailyEmailEnabled: false }).expect(200);
    expect(
      (await db.getRepository(NotificationJob).findOneByOrFail({ id: pending }))
        .status,
    ).toBe(Status.CANCELLED);
    await preferences({ dailyEmailEnabled: true }).expect(200);
    await retry(pending).expect(202);
    await db
      .getRepository(NotificationPreference)
      .update(
        { companyId: companyA.id, userId: adminId },
        { dailyEmailEnabled: false },
      );
    sendDailyReport.mockClear();
    await worker.processOne();
    expect(sendDailyReport).not.toHaveBeenCalled();
    expect(
      (await db.getRepository(NotificationJob).findOneByOrFail({ id: pending }))
        .status,
    ).toBe(Status.CANCELLED);
    await db
      .getRepository(NotificationPreference)
      .update(
        { companyId: companyA.id, userId: adminId },
        { dailyEmailEnabled: true },
      );
    await retry(pending).expect(202);
    await db.getRepository(User).update({ id: adminId }, { isActive: false });
    sendDailyReport.mockClear();
    await worker.processOne();
    expect(sendDailyReport).not.toHaveBeenCalled();
    expect(
      (await db.getRepository(NotificationJob).findOneByOrFail({ id: pending }))
        .status,
    ).toBe(Status.CANCELLED);
    await db.getRepository(User).update({ id: adminId }, { isActive: true });
    const recover = (await enqueue(day(4)).expect(202)).body.id;
    await db.getRepository(NotificationJob).update(
      { id: recover },
      {
        status: Status.PROCESSING,
        claimToken: randomUUID(),
        leaseUntil: new Date(Date.now() - 1000),
        attempts: 1,
      },
    );
    await worker.processOne();
    expect(
      (await db.getRepository(NotificationJob).findOneByOrFail({ id: recover }))
        .status,
    ).toBe(Status.SENT);
    const exhausted = (await enqueue(day(5)).expect(202)).body.id;
    await db.getRepository(NotificationJob).update(
      { id: exhausted },
      {
        status: Status.PROCESSING,
        claimToken: randomUUID(),
        leaseUntil: new Date(Date.now() - 1000),
        attempts: 3,
      },
    );
    await worker.processOne();
    expect(
      (
        await db
          .getRepository(NotificationJob)
          .findOneByOrFail({ id: exhausted })
      ).status,
    ).toBe(Status.FAILED);
  });

  it('schedules once per local day at the preferred time and respects inactive companies', async () => {
    await preferences({ dailyEmailTime: '18:00' }).expect(200);
    await db
      .getRepository(NotificationPreference)
      .update(
        { companyId: companyA.id, userId: adminId },
        { dailyEmailTime: '18:00' },
      );
    await db
      .getRepository(NotificationPreference)
      .createQueryBuilder()
      .update()
      .set({ dailyEmailEnabled: false })
      .where('user_id <> :id', { id: adminId })
      .execute();
    expect(await worker.scheduleDue(new Date('2031-01-01T14:59:00Z'))).toBe(0);
    await Promise.all([
      worker.scheduleDue(new Date('2031-01-01T15:00:00Z')),
      worker.scheduleDue(new Date('2031-01-01T15:00:00Z')),
    ]);
    expect(
      await db.getRepository(NotificationJob).countBy({
        companyId: companyA.id,
        userId: adminId,
        reportDate: '2031-01-01',
      }),
    ).toBe(1);
    expect(await worker.scheduleDue(new Date('2031-01-01T20:00:00Z'))).toBe(0);
    await db
      .getRepository(Company)
      .update({ id: companyA.id }, { isActive: false });
    expect(await worker.scheduleDue(new Date('2031-01-02T15:00:00Z'))).toBe(0);
    sendDailyReport.mockClear();
    await worker.processOne();
    expect(sendDailyReport).not.toHaveBeenCalled();
    await db
      .getRepository(Company)
      .update({ id: companyA.id }, { isActive: true });
  });

  const smtpTest = process.env.RUN_SMTP_TESTS === '1' ? it : it.skip;
  smtpTest(
    'delivers a real daily report to the local Mailpit inbox',
    async () => {
      const config = new ConfigService({
        SMTP_HOST: 'localhost',
        SMTP_PORT: 1025,
        SMTP_SECURE: 'false',
        MAIL_FROM: 'Üretim360 <noreply@uretim360.example>',
      });
      const mail = new MailService(config);
      const email = `report-${randomUUID()}@reports.example`;
      await db.getRepository(User).update({ id: adminId }, { email });
      const queued = await enqueue(day(6)).expect(202);
      sendDailyReport.mockImplementationOnce((recipient, snapshot, jobId) =>
        mail.sendDailyReport(recipient, snapshot, jobId),
      );
      await worker.processOne();
      expect(
        (
          await db
            .getRepository(NotificationJob)
            .findOneByOrFail({ id: queued.body.id })
        ).status,
      ).toBe(Status.SENT);
      const response = await fetch(
        `http://localhost:8025/api/v1/search?query=${encodeURIComponent('to:' + email)}`,
      );
      expect(response.ok).toBe(true);
      const data = (await response.json()) as {
        messages: Array<{ ID: string; Subject: string }>;
      };
      expect(data.messages).toHaveLength(1);
      expect(data.messages[0].Subject).toContain(day(6));
      const messageResponse = await fetch(
        `http://localhost:8025/api/v1/message/${data.messages[0].ID}`,
      );
      expect(messageResponse.ok).toBe(true);
      const message = (await messageResponse.json()) as { Text: string };
      expect(message.Text).toContain('İşlem adedi: 0');
      expect(message.Text).toContain('Bildirilen bitmiş ürün adedi: 0');
    },
  );
});
