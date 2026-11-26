import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { hashPassword } from '../src/common/security/password';
import { databaseConfig } from '../src/database/database.config';
import { AuthModule } from '../src/modules/auth/auth.module';
import { LoginLimit } from '../src/modules/auth/entities/login-limit.entity';
import { CompaniesModule } from '../src/modules/companies/companies.module';
import { Company } from '../src/modules/companies/entities/company.entity';
import { MailService } from '../src/modules/mail/mail.service';
import { ProductionLinesModule } from '../src/modules/production-lines/production-lines.module';
import { User } from '../src/modules/users/entities/user.entity';
import { UserRole } from '../src/modules/users/enums/user-role.enum';

// Kendi kendine kayıt → sistem yöneticisi onayı → deneme → abonelik bitince salt-okunur.
const integration = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;
integration('Self signup, approval and subscription', () => {
  const sent = {
    received: jest.fn(async () => undefined),
    notice: jest.fn(async () => undefined),
    approved: jest.fn(async () => undefined),
    rejected: jest.fn(async () => undefined),
  };
  let app: INestApplication;
  let db: DataSource;
  let control: DataSource;
  const schema = `signup_test_${randomUUID().replaceAll('-', '')}`;
  const password = 'Signup-test-password-123';
  let systemToken: string;
  const server = () => app.getHttpServer();
  const login = (email: string) =>
    request(server()).post('/auth/login').send({ email, password });
  const register = (body: Record<string, unknown>) =>
    request(server())
      .post('/auth/register')
      .send({
        companyName: 'Yeni Atölye',
        name: 'Başvuran Kişi',
        password,
        kvkkAcknowledged: true,
        ...body,
      });
  const system = () => ({ Authorization: `Bearer ${systemToken}` });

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
        CompaniesModule,
        ProductionLinesModule,
      ],
    })
      .overrideProvider(MailService)
      .useValue({
        sendSignupReceived: sent.received,
        sendSignupNotice: sent.notice,
        sendSignupApproved: sent.approved,
        sendSignupRejected: sent.rejected,
      })
      .compile();
    db = module.get(DataSource);
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    await db.getRepository(User).save(
      db.getRepository(User).create({
        email: 'root@signup.example',
        name: 'Root',
        role: UserRole.SYSTEM_ADMIN,
        companyId: null,
        passwordHash: await hashPassword(password),
      }),
    );
    systemToken = (await login('root@signup.example').expect(200)).body
      .accessToken;
  }, 30000);

  beforeEach(async () => {
    await db.getRepository(LoginLimit).clear();
  });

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

  it('validates the form and requires the KVKK acknowledgement', async () => {
    await register({
      email: 'a@signup.example',
      kvkkAcknowledged: false,
    }).expect(400);
    await register({ email: 'not-an-email' }).expect(400);
    await register({ email: 'b@signup.example', password: 'short' }).expect(
      400,
    );
    await register({ email: 'c@signup.example', phone: 'abc' }).expect(400);
    await register({ email: 'd@signup.example', role: 'systemadmin' }).expect(
      400,
    );
  });

  it('pending company cannot log in, sysadmin approves, trial starts', async () => {
    const created = await register({
      email: 'applicant@signup.example',
      phone: '0532 000 00 00',
    }).expect(201);
    expect(created.body.message).toContain('Başvurunuz alındı');
    expect(sent.received).toHaveBeenCalledWith(
      'applicant@signup.example',
      'Başvuran Kişi',
      'Yeni Atölye',
    );
    expect(sent.notice).toHaveBeenCalledWith(
      'root@signup.example',
      expect.objectContaining({ name: 'Yeni Atölye', phone: '0532 000 00 00' }),
      { name: 'Başvuran Kişi', email: 'applicant@signup.example' },
    );
    // Aynı e-postayla ikinci kayıt reddedilir.
    await register({ email: 'applicant@signup.example' }).expect(409);

    // Yanlış şifre: genel mesaj (başvuru durumu sızmaz). Doğru şifre: inceleniyor.
    const wrong = await request(server())
      .post('/auth/login')
      .send({ email: 'applicant@signup.example', password: 'Wrong-password-1' })
      .expect(401);
    expect(wrong.body.message).toBe('E-posta veya şifre hatalı.');
    const pending = await login('applicant@signup.example').expect(403);
    expect(pending.body.message).toContain('inceleniyor');

    const list = await request(server())
      .get('/system/companies')
      .query({ approvalStatus: 'pending' })
      .set(system())
      .expect(200);
    expect(list.body.total).toBe(1);
    const company = list.body.items[0];
    expect(company).toMatchObject({
      name: 'Yeni Atölye',
      isActive: false,
      approvalStatus: 'pending',
      phone: '0532 000 00 00',
    });
    expect(company.admins[0].email).toBe('applicant@signup.example');

    // Onaylanmadan "Aktifleştir" ile açılamaz.
    await request(server())
      .patch(`/system/companies/${company.id}/status`)
      .set(system())
      .send({ isActive: true })
      .expect(409);

    const approved = await request(server())
      .post(`/system/companies/${company.id}/approve`)
      .set(system())
      .send({})
      .expect(200);
    expect(approved.body).toMatchObject({
      isActive: true,
      approvalStatus: 'approved',
      plan: 'trial',
    });
    const days =
      (Date.parse(approved.body.subscriptionEndsAt) - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThan(14.1);
    expect(sent.approved).toHaveBeenCalledTimes(1);
    await request(server())
      .post(`/system/companies/${company.id}/approve`)
      .set(system())
      .send({})
      .expect(409);

    await login('applicant@signup.example').expect(200);
  });

  it('expired subscription makes the company read-only until renewed', async () => {
    const companyId = (
      await db.getRepository(Company).findOneByOrFail({ name: 'Yeni Atölye' })
    ).id;
    const token = (await login('applicant@signup.example').expect(200)).body
      .accessToken;
    const auth = { Authorization: `Bearer ${token}` };
    await request(server())
      .post('/company/production-lines')
      .set(auth)
      .send({ name: 'Bant 1' })
      .expect(201);

    // Abonelik dün bitti.
    const yesterday = new Date(Date.now() - 86400000)
      .toISOString()
      .slice(0, 10);
    await request(server())
      .patch(`/system/companies/${companyId}/subscription`)
      .set(system())
      .send({ plan: 'monthly', endsOn: yesterday })
      .expect(200);
    const blocked = await request(server())
      .post('/company/production-lines')
      .set(auth)
      .send({ name: 'Bant 2' })
      .expect(402);
    expect(blocked.body.message).toContain('Aboneliğinizin süresi doldu');
    await request(server())
      .get('/company/production-lines')
      .set(auth)
      .expect(200);

    // Ödeme alındı: süresiz yapılınca tekrar yazılabilir; tarih gerekmez.
    await request(server())
      .patch(`/system/companies/${companyId}/subscription`)
      .set(system())
      .send({ plan: 'monthly', endsOn: null })
      .expect(400);
    const renewed = await request(server())
      .patch(`/system/companies/${companyId}/subscription`)
      .set(system())
      .send({ plan: 'unlimited', endsOn: null })
      .expect(200);
    expect(renewed.body.subscriptionEndsAt).toBeNull();
    await request(server())
      .post('/company/production-lines')
      .set(auth)
      .send({ name: 'Bant 2' })
      .expect(201);
    // Şirket yöneticisi abonelik ayarlayamaz.
    await request(server())
      .patch(`/system/companies/${companyId}/subscription`)
      .set(auth)
      .send({ plan: 'unlimited', endsOn: null })
      .expect(403);
  });

  it('rejected applicants are told so and stay closed', async () => {
    await register({
      email: 'rejected@signup.example',
      companyName: 'Reddedilen',
    }).expect(201);
    const company = await db
      .getRepository(Company)
      .findOneByOrFail({ name: 'Reddedilen' });
    await request(server())
      .post(`/system/companies/${company.id}/reject`)
      .set(system())
      .send({ reason: 'Eksik bilgi' })
      .expect(200);
    expect(sent.rejected).toHaveBeenCalledWith(
      'rejected@signup.example',
      'Başvuran Kişi',
      'Reddedilen',
      'Eksik bilgi',
    );
    const denied = await login('rejected@signup.example').expect(403);
    expect(denied.body.message).toContain('onaylanmadı');
    await request(server())
      .post(`/system/companies/${company.id}/approve`)
      .set(system())
      .send({})
      .expect(409);
  });

  it('existing companies stay approved and unlimited', async () => {
    const legacy = await request(server())
      .post('/system/companies')
      .set(system())
      .send({ name: 'Eski Müşteri' })
      .expect(201);
    expect(legacy.body).toMatchObject({
      isActive: true,
      approvalStatus: 'approved',
      plan: 'unlimited',
      subscriptionEndsAt: null,
    });
  });
});
