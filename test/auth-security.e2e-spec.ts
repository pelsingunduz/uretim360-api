import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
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
    }).compile();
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
});
