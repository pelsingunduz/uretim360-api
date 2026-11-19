import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../src/modules/mail/mail.service';
import { PasswordReset } from '../src/modules/auth/entities/password-reset.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { databaseConfig } from '../src/database/database.config';
import { AuthModule } from '../src/modules/auth/auth.module';
import { CompaniesModule } from '../src/modules/companies/companies.module';
import { Company } from '../src/modules/companies/entities/company.entity';
import { User } from '../src/modules/users/entities/user.entity';
import { UserRole } from '../src/modules/users/enums/user-role.enum';
import { Session } from '../src/modules/auth/entities/session.entity';
import { LoginLimit } from '../src/modules/auth/entities/login-limit.entity';
import { hashPassword } from '../src/common/security/password';
import { hashToken } from '../src/common/security/token';

// Ayrı test şeması kullanılır; uygulamanın mevcut şirket ve hesaplarına dokunulmaz.
const integration = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;
integration('Auth security with PostgreSQL', () => {
  const sentMail: Array<{ email: string; token: string }> = [];
  const sendPasswordReset = jest.fn(async (email: string, token: string) => {
    sentMail.push({ email, token });
  });
  const passwordLinks: Array<{ email: string; token: string }> = [];
  const sendPasswordLink = jest.fn(
    async (email: string, _name: string, _company: string, token: string) => {
      passwordLinks.push({ email, token });
    },
  );
  const invitations: Array<{ email: string; company: string; token: string }> =
    [];
  const sendInvitation = jest.fn(
    async (email: string, _name: string, company: string, token: string) => {
      invitations.push({ email, company, token });
    },
  );
  let app: INestApplication;
  let db: DataSource;
  let control: DataSource;
  const schema = `security_test_${randomUUID().replaceAll('-', '')}`;
  const password = 'Local-test-password-123';
  let companyA: Company;
  let companyB: Company;
  let admin: User;
  let worker: User;
  let other: User;
  let adminToken: string;
  let workerToken: string;
  let systemToken: string;
  const auth = (token: string) => `Bearer ${token}`;
  const login = (email: string) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });
  const me = (token: string) =>
    request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', auth(token));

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
      ],
    })
      .overrideProvider(MailService)
      .useValue({ sendPasswordReset, sendInvitation, sendPasswordLink })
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
    const companies = db.getRepository(Company);
    companyA = await companies.save(companies.create({ name: 'Test A' }));
    companyB = await companies.save(companies.create({ name: 'Test B' }));
    const users = db.getRepository(User);
    const passwordHash = await hashPassword(password);
    const create = (email: string, role: UserRole, companyId: number | null) =>
      users.save(
        users.create({
          email,
          name: 'Test User',
          role,
          companyId,
          passwordHash,
        }),
      );
    admin = await create(
      'admin@test.example',
      UserRole.COMPANY_ADMIN,
      companyA.id,
    );
    worker = await create(
      'worker@test.example',
      UserRole.EMPLOYER,
      companyA.id,
    );
    other = await create('other@test.example', UserRole.EMPLOYER, companyB.id);
    await create('system@test.example', UserRole.SYSTEM_ADMIN, null);
    adminToken = (await login(admin.email).expect(200)).body.accessToken;
    workerToken = (await login(worker.email).expect(200)).body.accessToken;
    systemToken = (await login('system@test.example').expect(200)).body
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

  it('rejects missing or fabricated tokens', async () => {
    await request(app.getHttpServer()).get('/company/me').expect(401);
    await me('a'.repeat(64)).expect(401);
  });
  it('derives company scope from the session, ignoring forged query fields', async () => {
    const result = await request(app.getHttpServer())
      .get('/company/me')
      .query({ companyId: companyB.id, role: 'systemadmin' })
      .set('Authorization', auth(workerToken))
      .expect(200);
    expect(result.body.id).toBe(companyA.id);
  });
  it('allows companyadmin but denies employer and systemadmin on company user details', async () => {
    const endpoint = `/company/users/${worker.id}`;
    const result = await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', auth(adminToken))
      .expect(200);
    expect(result.body.id).toBe(worker.id);
    expect(result.body.passwordHash).toBeUndefined();
    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', auth(workerToken))
      .expect(403);
    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', auth(systemToken))
      .expect(403);
  });
  it('returns 404 when a companyadmin requests another company user', async () => {
    await request(app.getHttpServer())
      .get(`/company/users/${other.id}`)
      .set('Authorization', auth(adminToken))
      .expect(404);
  });
  it('checks current role on each request instead of trusting stale token claims', async () => {
    const users = db.getRepository(User);
    await users.update(admin.id, { role: UserRole.EMPLOYER });
    try {
      await request(app.getHttpServer())
        .get(`/company/users/${worker.id}`)
        .set('Authorization', auth(adminToken))
        .expect(403);
    } finally {
      await users.update(admin.id, { role: UserRole.COMPANY_ADMIN });
    }
  });
  it('blocks an inactive user with an existing token and denies new login', async () => {
    const users = db.getRepository(User);
    await users.update(worker.id, { isActive: false });
    try {
      await me(workerToken).expect(401);
      await login(worker.email).expect(401);
    } finally {
      await users.update(worker.id, { isActive: true });
    }
  });
  it('blocks an inactive company with an existing token and denies new login', async () => {
    const companies = db.getRepository(Company);
    await companies.update(companyA.id, { isActive: false });
    try {
      await me(adminToken).expect(401);
      await login(admin.email).expect(401);
      await me(systemToken).expect(200);
    } finally {
      await companies.update(companyA.id, { isActive: true });
    }
  });
  it('rejects expired sessions', async () => {
    const token = (await login(worker.email).expect(200)).body.accessToken;
    await db
      .getRepository(Session)
      .update(
        { tokenHash: hashToken(token) },
        { expiresAt: new Date(Date.now() - 1000) },
      );
    await me(token).expect(401);
  });
  it('revokes only the current session on logout', async () => {
    const token = (await login(worker.email).expect(200)).body.accessToken;
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', auth(token))
      .expect(204);
    await me(token).expect(401);
    await me(workerToken).expect(200);
  });
  it('systemadmin creates, lists, reads, updates companies and creates companyadmin', async () => {
    const system = () => ({ Authorization: auth(systemToken) });
    await request(app.getHttpServer())
      .post('/system/companies')
      .set(system())
      .send({ name: '   ' })
      .expect(400);
    const created = await request(app.getHttpServer())
      .post('/system/companies')
      .set(system())
      .send({ name: '  Managed Company  ' })
      .expect(201);
    const id = created.body.id;
    expect(created.body.name).toBe('Managed Company');
    await request(app.getHttpServer())
      .get(`/system/companies/${id}`)
      .set(system())
      .expect(200);
    const list = await request(app.getHttpServer())
      .get('/system/companies')
      .query({ search: 'Managed', limit: 1 })
      .set(system())
      .expect(200);
    expect(list.body.items[0].id).toBe(id);
    expect(list.body.total).toBe(1);
    await request(app.getHttpServer())
      .get('/system/companies')
      .query({ limit: 0 })
      .set(system())
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/system/companies/${id}`)
      .set(system())
      .send({ name: 'Updated Company' })
      .expect(200);
    await request(app.getHttpServer())
      .get('/system/companies')
      .set('Authorization', auth(adminToken))
      .expect(403);
    await request(app.getHttpServer())
      .get('/system/companies/999999999999999')
      .set(system())
      .expect(400);
    const dto = {
      name: 'Company Admin',
      email: 'managed-admin@test.example',
      password,
    };
    const adminCreated = await request(app.getHttpServer())
      .post(`/system/companies/${id}/admins`)
      .set(system())
      .send(dto)
      .expect(201);
    expect(adminCreated.body.role).toBe('companyadmin');
    expect(adminCreated.body.companyId).toBe(id);
    expect(adminCreated.body.passwordHash).toBeUndefined();
    await request(app.getHttpServer())
      .post(`/system/companies/${id}/admins`)
      .set(system())
      .send(dto)
      .expect(409);
  });

  it('remember-me sessions last 30 days and normal sessions 8 hours', async () => {
    const normal = await login(admin.email).expect(200);
    expect(normal.body.expiresIn).toBe(8 * 60 * 60);
    const remembered = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: admin.email, password, rememberMe: true })
      .expect(200);
    expect(remembered.body.expiresIn).toBe(30 * 24 * 60 * 60);
    const stored = await db
      .getRepository(Session)
      .findOneByOrFail({ tokenHash: hashToken(remembered.body.accessToken) });
    expect(stored.persistent).toBe(true);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: admin.email, password, rememberMe: 'yes' })
      .expect(400);
  });

  it('active sessions slide forward instead of expiring mid-shift', async () => {
    const token = (await login(admin.email).expect(200)).body.accessToken;
    const sessions = db.getRepository(Session);
    const session = await sessions.findOneByOrFail({
      tokenHash: hashToken(token),
    });
    // Oturumun bitmesine 1 saat kalmış gibi yap; istek gelince 8 saate uzamalı.
    await sessions.update(
      { id: session.id },
      { expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    );
    await me(token).expect(200);
    const after = await sessions.findOneByOrFail({ id: session.id });
    expect(after.expiresAt.getTime() - Date.now()).toBeGreaterThan(
      7.9 * 60 * 60 * 1000,
    );
  });

  it('admins can send a password link or set a temporary password for their own employees only', async () => {
    const headers = { Authorization: auth(adminToken) };
    const created = await request(app.getHttpServer())
      .post('/company/users')
      .set(headers)
      .send({
        name: 'Forgetful Worker',
        email: 'forgetful@test.example',
        password,
      })
      .expect(201);
    const id = created.body.id as number;
    const oldToken = (await login('forgetful@test.example').expect(200)).body
      .accessToken;

    const link = await request(app.getHttpServer())
      .post(`/company/users/${id}/password-link`)
      .set(headers)
      .expect(200);
    expect(link.body).toEqual({ sent: true, email: 'forgetful@test.example' });
    const mailed = passwordLinks.find(
      (l) => l.email === 'forgetful@test.example',
    )!;
    // Art arda gönderim engellenir.
    await request(app.getHttpServer())
      .post(`/company/users/${id}/password-link`)
      .set(headers)
      .expect(409);
    // Başka şirketin hesabına ve yönetici hesabına dokunulamaz.
    await request(app.getHttpServer())
      .post(`/company/users/${other.id}/password-link`)
      .set(headers)
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/company/users/${admin.id}/password`)
      .set(headers)
      .send({ password: 'Another-temp-pass-1' })
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/company/users/${id}/password`)
      .set({ Authorization: auth(workerToken) })
      .send({ password: 'Another-temp-pass-1' })
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/company/users/${id}/password`)
      .set(headers)
      .send({ password: 'short' })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/company/users/${id}/password`)
      .set(headers)
      .send({ password: 'Temporary-pass-123' })
      .expect(204);
    // Eski oturum ve bekleyen bağlantı iptal edildi; geçici şifre çalışır.
    await me(oldToken).expect(401);
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: mailed.token, newPassword: password })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'forgetful@test.example', password: 'Temporary-pass-123' })
      .expect(200);

    // Sistem yöneticisi şirket yöneticisine bağlantı gönderebilir; çalışana gönderemez.
    await request(app.getHttpServer())
      .post(`/system/companies/${companyA.id}/admins/${id}/password-link`)
      .set({ Authorization: auth(systemToken) })
      .expect(404);
    const adminLink = await request(app.getHttpServer())
      .post(`/system/companies/${companyA.id}/admins/${admin.id}/password-link`)
      .set({ Authorization: auth(systemToken) })
      .expect(200);
    expect(adminLink.body.sent).toBe(true);
  });

  it('creates accounts without a password by e-mailing a 72-hour set-password invitation', async () => {
    const created = await request(app.getHttpServer())
      .post('/company/users')
      .set({ Authorization: auth(adminToken) })
      .send({ name: 'Invited Worker', email: 'invited@test.example' })
      .expect(201);
    expect(created.body.invitationSent).toBe(true);
    const invitation = invitations.find(
      (i) => i.email === 'invited@test.example',
    )!;
    expect(invitation.company).toBe(companyA.name);
    // Davet edilen kişi şifre belirlemeden giriş yapamaz (şifre kimsenin bilmediği rastgele değer).
    await login('invited@test.example').expect(401);
    const reset = await db
      .getRepository(PasswordReset)
      .findOneByOrFail({ userId: created.body.id });
    expect(reset.expiresAt.getTime() - Date.now()).toBeGreaterThan(
      71 * 60 * 60 * 1000,
    );
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: invitation.token, newPassword: password })
      .expect(204);
    await login('invited@test.example').expect(200);

    const companies = await request(app.getHttpServer())
      .get('/system/companies')
      .set({ Authorization: auth(systemToken) })
      .query({ search: companyA.name })
      .expect(200);
    const listed = companies.body.items.find(
      (c: { id: number }) => c.id === companyA.id,
    );
    expect(listed.admins.map((a: { email: string }) => a.email)).toContain(
      admin.email,
    );
    expect(listed.admins[0].passwordHash).toBeUndefined();
  });

  it('companyadmin manages own employers without role escalation or cross-tenant edits', async () => {
    const endpoint = '/company/users';
    const headers = { Authorization: auth(adminToken) };
    const dto = {
      name: 'Managed Worker',
      email: 'managed-worker@test.example',
      password,
    };
    await request(app.getHttpServer())
      .post(endpoint)
      .set(headers)
      .send({ ...dto, role: 'companyadmin' })
      .expect(400);
    await request(app.getHttpServer())
      .post(endpoint)
      .set(headers)
      .send({ ...dto, companyId: companyB.id })
      .expect(400);
    const created = await request(app.getHttpServer())
      .post(endpoint)
      .set(headers)
      .send(dto)
      .expect(201);
    const id = created.body.id;
    expect(created.body.role).toBe('employer');
    expect(created.body.companyId).toBe(companyA.id);
    const token = (await login(dto.email).expect(200)).body.accessToken;
    const list = await request(app.getHttpServer())
      .get(endpoint)
      .set(headers)
      .query({ search: 'Managed Worker', limit: 1, isActive: true })
      .expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].companyId).toBe(companyA.id);
    await request(app.getHttpServer())
      .get(endpoint)
      .set(headers)
      .query({ isActive: 'garbage' })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${id}`)
      .set(headers)
      .send({ name: null })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${id}`)
      .set(headers)
      .send({ role: 'systemadmin' })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${other.id}`)
      .set(headers)
      .send({ name: 'Hacked' })
      .expect(404);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${admin.id}`)
      .set(headers)
      .send({ name: 'Edited admin' })
      .expect(404);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${id}`)
      .set(headers)
      .send({ name: 'Renamed', email: 'renamed@test.example' })
      .expect(200);
    await me(token).expect(401);
    const nextToken = (await login('renamed@test.example').expect(200)).body
      .accessToken;
    await request(app.getHttpServer())
      .patch(`${endpoint}/${id}/status`)
      .set(headers)
      .send({ isActive: false })
      .expect(200);
    await me(nextToken).expect(401);
    await login('renamed@test.example').expect(401);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${id}/status`)
      .set(headers)
      .send({ isActive: true })
      .expect(200);
    await me(nextToken).expect(401);
    await login('renamed@test.example').expect(200);
  });

  it('company status revokes sessions permanently without deleting users', async () => {
    const created = await request(app.getHttpServer())
      .post('/system/companies')
      .set('Authorization', auth(systemToken))
      .send({ name: 'Status Company' })
      .expect(201);
    const id = created.body.id;
    const dto = {
      name: 'Status Admin',
      email: 'status-admin@test.example',
      password,
    };
    await request(app.getHttpServer())
      .post(`/system/companies/${id}/admins`)
      .set('Authorization', auth(systemToken))
      .send(dto)
      .expect(201);
    const token = (await login(dto.email).expect(200)).body.accessToken;
    const endpoint = `/system/companies/${id}/status`;
    await request(app.getHttpServer())
      .patch(endpoint)
      .set('Authorization', auth(systemToken))
      .send({ isActive: false })
      .expect(200);
    await me(token).expect(401);
    await login(dto.email).expect(401);
    await request(app.getHttpServer())
      .post(`/system/companies/${id}/admins`)
      .set('Authorization', auth(systemToken))
      .send({ ...dto, email: 'inactive@test.example' })
      .expect(404);
    expect(await db.getRepository(User).existsBy({ email: dto.email })).toBe(
      true,
    );
    await request(app.getHttpServer())
      .patch(endpoint)
      .set('Authorization', auth(systemToken))
      .send({ isActive: true })
      .expect(200);
    await me(token).expect(401);
    await login(dto.email).expect(200);
  });

  it('updates own profile and changes password, revoking all sessions', async () => {
    const users = db.getRepository(User);
    const user = await users.save(
      users.create({
        email: 'profile@test.example',
        name: 'Profile User',
        companyId: companyA.id,
        role: UserRole.EMPLOYER,
        passwordHash: await hashPassword(password),
      }),
    );
    const token1 = (await login(user.email).expect(200)).body.accessToken;
    const token2 = (await login(user.email).expect(200)).body.accessToken;
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', auth(token1))
      .send({ name: 'New Name' })
      .expect(200);
    expect((await me(token1).expect(200)).body.name).toBe('New Name');
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', auth(token1))
      .send({ name: 'Bad', role: 'systemadmin' })
      .expect(400);
    const nextPassword = 'Changed-password-123!';
    await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Authorization', auth(token1))
      .send({ currentPassword: 'wrong', newPassword: nextPassword })
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Authorization', auth(token1))
      .send({ currentPassword: password, newPassword: password })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Authorization', auth(token1))
      .send({ currentPassword: password, newPassword: nextPassword })
      .expect(204);
    await me(token1).expect(401);
    await me(token2).expect(401);
    await login(user.email).expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: nextPassword })
      .expect(200);
  });

  it('returns generic forgot responses and sends one-time recovery, without leaking tokens', async () => {
    sentMail.length = 0;
    const users = db.getRepository(User);
    const user = await users.save(
      users.create({
        email: 'recovery@test.example',
        name: 'Recovery User',
        companyId: companyA.id,
        role: UserRole.EMPLOYER,
        passwordHash: await hashPassword(password),
      }),
    );
    const token = (await login(user.email).expect(200)).body.accessToken;
    const existing = await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: user.email })
      .expect(200);
    const unknown = await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: 'unknown@test.example' })
      .expect(200);
    expect(existing.body).toEqual(unknown.body);
    expect(existing.body.token).toBeUndefined();
    expect(sentMail).toHaveLength(1);
    await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: user.email })
      .expect(200);
    expect(sentMail).toHaveLength(1);
    const resetToken = sentMail[0].token;
    const stored = await db.getRepository(PasswordReset).findOneOrFail({
      where: { userId: user.id },
      select: { tokenHash: true, id: true },
    });
    expect(stored.tokenHash).toBe(hashToken(resetToken));
    expect(stored.tokenHash).not.toBe(resetToken);
    const page = await request(app.getHttpServer())
      .get('/auth/reset-password')
      .query({ token: resetToken })
      .expect(200);
    expect(page.headers['referrer-policy']).toBe('no-referrer');
    expect(page.headers['cache-control']).toBe('no-store');
    const newPassword = 'Recovered-password-123!';
    const responses = await Promise.all(
      [1, 2].map(() =>
        request(app.getHttpServer())
          .post('/auth/reset-password')
          .send({ token: resetToken, newPassword }),
      ),
    );
    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      204, 400,
    ]);
    await me(token).expect(401);
    await login(user.email).expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: newPassword })
      .expect(200);
  });

  it('rejects expired recovery codes and codes for inactive accounts', async () => {
    sentMail.length = 0;
    const users = db.getRepository(User);
    const user = await users.save(
      users.create({
        email: 'expiry@test.example',
        name: 'Expiry User',
        companyId: companyA.id,
        role: UserRole.EMPLOYER,
        passwordHash: await hashPassword(password),
      }),
    );
    await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: user.email })
      .expect(200);
    const token = sentMail[0].token;
    await db
      .getRepository(PasswordReset)
      .update({ userId: user.id }, { expiresAt: new Date(Date.now() - 1000) });
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, newPassword: 'Expired-password-123!' })
      .expect(400);
    await users.update(user.id, { isActive: false });
    const previousCount = sentMail.length;
    await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: user.email })
      .expect(200);
    expect(sentMail).toHaveLength(previousCount);
  });

  it('can deliver a recovery email to local Mailpit over SMTP', async () => {
    if (process.env.RUN_SMTP_TESTS !== '1') return;
    const mail = new MailService(
      new ConfigService({
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: '1025',
        SMTP_SECURE: 'false',
        MAIL_FROM: 'Üretim360 <noreply@uretim360.example>',
        APP_URL: 'http://localhost:3000',
        WEB_URL: '',
      }),
    );
    const email = `mailpit-${schema}@test.example`;
    const users = db.getRepository(User);
    await users.save(
      users.create({
        email,
        name: 'SMTP Recovery Test',
        companyId: companyA.id,
        role: UserRole.EMPLOYER,
        passwordHash: await hashPassword(password),
      }),
    );
    const oldToken = (await login(email).expect(200)).body.accessToken;
    sendPasswordReset.mockImplementationOnce(async (recipient, token) => {
      await mail.sendPasswordReset(recipient, token);
    });
    await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email })
      .expect(200);
    const response = await fetch('http://127.0.0.1:8025/api/v1/messages');
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      messages: Array<{
        ID: string;
        To: Array<{ Address: string }>;
        Subject: string;
      }>;
    };
    const delivered = data.messages.find(
      (message) =>
        message.Subject === 'Üretim360 şifre yenileme' &&
        message.To.some((to) => to.Address === email),
    );
    expect(delivered).toBeDefined();
    const messageResponse = await fetch(
      `http://127.0.0.1:8025/api/v1/message/${delivered!.ID}`,
    );
    expect(messageResponse.status).toBe(200);
    const message = (await messageResponse.json()) as { Text: string };
    const link = message.Text.match(
      /http:\/\/localhost:3000\/auth\/reset-password\?token=([a-f0-9]{64})/,
    );
    expect(link).not.toBeNull();
    const token = link![1];
    await request(app.getHttpServer())
      .get('/auth/reset-password')
      .query({ token })
      .expect(200);
    const newPassword = 'Mailpit-recovered-password-123!';
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, newPassword })
      .expect(204);
    await me(oldToken).expect(401);
    await login(email).expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: newPassword })
      .expect(200);
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, newPassword })
      .expect(400);
  });

  it('allows 20 concurrent attempts per IP, blocks the 21st, and resets after expiry', async () => {
    await db.getRepository(LoginLimit).clear();
    const attempts = await Promise.all(
      Array.from({ length: 21 }, () =>
        request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: 'missing@test.example', password: 'wrong' }),
      ),
    );
    expect(attempts.filter((result) => result.status === 401)).toHaveLength(20);
    const blocked = attempts.filter((result) => result.status === 429);
    expect(blocked).toHaveLength(1);
    expect(Number(blocked[0].headers['retry-after'])).toBeGreaterThan(0);
    // X-Forwarded-For is not trusted by the default Express setup.
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', '203.0.113.1')
      .send({ email: admin.email, password })
      .expect(429);
    await db
      .getRepository(LoginLimit)
      .createQueryBuilder()
      .update()
      .set({ resetsAt: new Date(Date.now() - 1000) })
      .execute();
    await login(admin.email).expect(200);
  }, 15000);
  it('does not count successful logins against the IP limit', async () => {
    await db.getRepository(LoginLimit).clear();
    // Aynı dış IP'den (ör. fabrika ağı) limitin üzerinde başarılı giriş.
    for (let i = 0; i < 25; i += 1) await login(admin.email).expect(200);
    const [limit] = await db.getRepository(LoginLimit).find();
    expect(limit.attempts).toBe(0);
    // Başarısız denemeler yine sayılır.
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: admin.email, password: 'wrong-password-123' })
      .expect(401);
    const [afterFailure] = await db.getRepository(LoginLimit).find();
    expect(afterFailure.attempts).toBe(1);
  }, 30000);
  it('limits each client separately behind trusted proxies', async () => {
    await db.getRepository(LoginLimit).clear();
    const express = app.getHttpAdapter().getInstance();
    express.set('trust proxy', 1);
    try {
      const fail = (ip: string) =>
        request(app.getHttpServer())
          .post('/auth/login')
          .set('X-Forwarded-For', ip)
          .send({ email: 'missing@test.example', password: 'wrong' });
      for (let i = 0; i < 20; i += 1) await fail('198.51.100.7').expect(401);
      await fail('198.51.100.7').expect(429);
      // Aynı vekil arkasındaki başka bir istemci etkilenmez.
      await request(app.getHttpServer())
        .post('/auth/login')
        .set('X-Forwarded-For', '198.51.100.8')
        .send({ email: admin.email, password })
        .expect(200);
    } finally {
      express.set('trust proxy', false);
      await db.getRepository(LoginLimit).clear();
    }
  }, 30000);
  it('sends frontend reset links with the token in a fragment when WEB_URL is configured', async () => {
    if (process.env.RUN_SMTP_TESTS !== '1') return;
    const mail = new MailService(
      new ConfigService({
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: '1025',
        SMTP_SECURE: 'false',
        MAIL_FROM: 'Üretim360 <noreply@uretim360.example>',
        WEB_URL: 'http://localhost:5173',
      }),
    );
    const email = `frontend-${randomUUID()}@test.example`;
    const token = 'a'.repeat(64);
    await mail.sendPasswordReset(email, token);
    const response = await fetch(
      `http://127.0.0.1:8025/api/v1/search?query=${encodeURIComponent('to:' + email)}`,
    );
    expect(response.ok).toBe(true);
    const data = (await response.json()) as { messages: Array<{ ID: string }> };
    expect(data.messages).toHaveLength(1);
    const messageResponse = await fetch(
      `http://127.0.0.1:8025/api/v1/message/${data.messages[0].ID}`,
    );
    const message = (await messageResponse.json()) as { Text: string };
    expect(message.Text).toContain(`http://localhost:5173/#reset=${token}`);
  });
});
