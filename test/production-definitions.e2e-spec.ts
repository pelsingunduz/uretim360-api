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
const definitions = [
  {
    route: 'production-lines',
    body: { name: 'Bant A', color: '#aabbcc' },
    uniqueName: true,
  },
  { route: 'workers', body: { name: 'Ali Yılmaz' }, uniqueName: false },
  {
    route: 'operations',
    body: { name: 'Dikim', category: 'Montaj' },
    uniqueName: true,
  },
  {
    route: 'time-slots',
    body: { name: 'Sabah', startTime: '08:00', endTime: '09:00' },
    uniqueName: true,
  },
  {
    route: 'products',
    body: { name: 'Tişört', code: ' tsh-001 ', colorCode: 'NAVY' },
    uniqueName: false,
  },
];

integration('Production definitions with PostgreSQL', () => {
  let app: INestApplication;
  let db: DataSource;
  let control: DataSource;
  let companyA: Company;
  let companyB: Company;
  let adminA: string;
  let adminB: string;
  let employer: string;
  let system: string;
  const schema = `definitions_test_${randomUUID().replaceAll('-', '')}`;
  const password = 'Definitions-test-password-123!';
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = (email: string) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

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
        ProductionLinesModule,
        WorkersModule,
        OperationsModule,
        TimeSlotsModule,
        ProductsModule,
      ],
    }).compile();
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

  it.each(definitions)(
    '$route: tenant isolation, roles, validation and lifecycle',
    async ({ route, body, uniqueName }) => {
      const endpoint = `/company/${route}`;
      await request(app.getHttpServer()).get(endpoint).expect(401);
      await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(system))
        .expect(403);
      await request(app.getHttpServer())
        .post(endpoint)
        .set(auth(employer))
        .send(body)
        .expect(403);
      await request(app.getHttpServer())
        .post(endpoint)
        .set(auth(adminA))
        .send({ ...body, companyId: companyB.id })
        .expect(400);
      await request(app.getHttpServer())
        .post(endpoint)
        .set(auth(adminA))
        .send({ ...body, isActive: false })
        .expect(400);
      await request(app.getHttpServer())
        .post(endpoint)
        .set(auth(adminA))
        .send({ ...body, name: '   ' })
        .expect(400);
      const created = await request(app.getHttpServer())
        .post(endpoint)
        .set(auth(adminA))
        .send(body)
        .expect(201);
      const id = created.body.id;
      expect(created.body.companyId).toBe(companyA.id);
      expect(created.body.isActive).toBe(true);
      const other = await request(app.getHttpServer())
        .post(endpoint)
        .set(auth(adminB))
        .send(body)
        .expect(201);
      const foreignId = other.body.id;
      const list = await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(adminA))
        .query({ limit: 1, search: body.name })
        .expect(200);
      expect(list.body.items).toHaveLength(1);
      expect(list.body.total).toBe(1);
      expect(list.body.items[0].companyId).toBe(companyA.id);
      await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(adminA))
        .query({ page: 0 })
        .expect(400);
      await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(adminA))
        .query({ companyId: companyB.id })
        .expect(400);
      await request(app.getHttpServer())
        .get(`${endpoint}/${id}`)
        .set(auth(employer))
        .expect(200);
      await request(app.getHttpServer())
        .get(`${endpoint}/${foreignId}`)
        .set(auth(adminA))
        .expect(404);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${foreignId}`)
        .set(auth(adminA))
        .send({ name: 'Hacked' })
        .expect(404);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${foreignId}/status`)
        .set(auth(adminA))
        .send({ isActive: false })
        .expect(404);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}`)
        .set(auth(employer))
        .send({ name: 'Hacked' })
        .expect(403);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}/status`)
        .set(auth(employer))
        .send({ isActive: false })
        .expect(403);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}`)
        .set(auth(adminA))
        .send({})
        .expect(400);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}`)
        .set(auth(adminA))
        .send({ name: null })
        .expect(400);
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}`)
        .set(auth(adminA))
        .send({ companyId: companyB.id })
        .expect(400);
      const renamed = await request(app.getHttpServer())
        .patch(`${endpoint}/${id}`)
        .set(auth(adminA))
        .send({ name: `${body.name} Yeni` })
        .expect(200);
      expect(renamed.body.name).toBe(`${body.name} Yeni`);
      if (route === 'production-lines')
        expect(renamed.body.color).toBe('#AABBCC');
      if (route === 'operations') expect(renamed.body.category).toBe('Montaj');
      if (route === 'products') expect(renamed.body.code).toBe('TSH-001');
      if (route === 'time-slots') expect(renamed.body.startTime).toBe('08:00');
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}/status`)
        .set(auth(adminA))
        .send({ isActive: false })
        .expect(200);
      await request(app.getHttpServer())
        .get(`${endpoint}/${id}`)
        .set(auth(employer))
        .expect(404);
      const activeOnly = await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(employer))
        .expect(200);
      expect(activeOnly.body.total).toBe(0);
      await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(employer))
        .query({ isActive: false })
        .expect(403);
      const inactive = await request(app.getHttpServer())
        .get(endpoint)
        .set(auth(adminA))
        .query({ isActive: false })
        .expect(200);
      expect(inactive.body.items[0].id).toBe(id);
      if (uniqueName) {
        const same = { ...body, name: `${body.name} Yeni` };
        await request(app.getHttpServer())
          .post(endpoint)
          .set(auth(adminA))
          .send(same)
          .expect(409);
      }
      await request(app.getHttpServer())
        .patch(`${endpoint}/${id}/status`)
        .set(auth(adminA))
        .send({ isActive: true })
        .expect(200);
      await request(app.getHttpServer())
        .get(`${endpoint}/${id}`)
        .set(auth(employer))
        .expect(200);
      await request(app.getHttpServer())
        .delete(`${endpoint}/${id}`)
        .set(auth(adminA))
        .expect(404);
    },
  );

  it('supports overnight slots, rejects equal times, and validates partial updates', async () => {
    const endpoint = '/company/time-slots';
    const created = await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Gece', startTime: '22:00', endTime: '06:00' })
      .expect(201);
    expect(created.body.crossesMidnight).toBe(true);
    const id = created.body.id;
    await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Boş', startTime: '08:00', endTime: '08:00' })
      .expect(400);
    await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Hatalı', startTime: '25:00', endTime: '09:00' })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`${endpoint}/${id}`)
      .set(auth(adminA))
      .send({ startTime: '06:00' })
      .expect(400);
    const updated = await request(app.getHttpServer())
      .patch(`${endpoint}/${id}`)
      .set(auth(adminA))
      .send({ endTime: '07:00' })
      .expect(200);
    expect(updated.body.startTime).toBe('22:00');
    expect(updated.body.endTime).toBe('07:00');
  });

  it('normalizes optional product codes, supports clearing, and keeps workers independent of users', async () => {
    const endpoint = '/company/products';
    const created = await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Kodlu', code: ' abc-1 ' })
      .expect(201);
    expect(created.body.code).toBe('ABC-1');
    await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Tekrar', code: 'abc-1' })
      .expect(409);
    await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminB))
      .send({ name: 'Diğer şirket', code: 'abc-1' })
      .expect(201);
    await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Kodsuz 1' })
      .expect(201);
    await request(app.getHttpServer())
      .post(endpoint)
      .set(auth(adminA))
      .send({ name: 'Kodsuz 2', code: ' ' })
      .expect(201);
    const cleared = await request(app.getHttpServer())
      .patch(`${endpoint}/${created.body.id}`)
      .set(auth(adminA))
      .send({ code: null })
      .expect(200);
    expect(cleared.body.code).toBeNull();
    await request(app.getHttpServer())
      .post('/company/production-lines')
      .set(auth(adminA))
      .send({ name: 'Hatalı renk', color: 'red' })
      .expect(400);
    const userCount = await db.getRepository(User).count();
    for (let i = 0; i < 2; i++)
      await request(app.getHttpServer())
        .post('/company/workers')
        .set(auth(adminA))
        .send({ name: 'Aynı İsim' })
        .expect(201);
    expect(await db.getRepository(User).count()).toBe(userCount);
  });
});
