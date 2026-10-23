import { ReportsModule } from '../src/modules/reports/reports.module';
import { productionCounts } from '../src/modules/reports/production-counts';
import { Operation } from '../src/modules/operations/entities/operation.entity';
import { ProductionModule } from '../src/modules/production/production.module';
import { ProductionRecord } from '../src/modules/production/entities/production-record.entity';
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
integration('Daily production report with PostgreSQL', () => {
  let app: INestApplication;
  let db: DataSource;
  let control: DataSource;
  let companyA: Company;
  let companyB: Company;
  let adminA: string;
  let adminB: string;
  let employer: string;
  let system: string;
  const schema = `daily_test_${randomUUID().replaceAll('-', '')}`;
  const password = 'Definitions-test-password-123!';
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = (email: string) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

  const endpoint = '/company/production-records';
  const history = '/company/production-history';
  let refs: Record<string, number>;
  let foreign: Record<string, number>;
  const create = (body: object, token = employer) =>
    request(app.getHttpServer()).post(endpoint).set(auth(token)).send(body);
  const update = (id: number, body: object, token = adminA) =>
    request(app.getHttpServer())
      .patch(`${endpoint}/${id}`)
      .set(auth(token))
      .send(body);
  const remove = (id: number, version: number) =>
    request(app.getHttpServer())
      .delete(`${endpoint}/${id}`)
      .set(auth(adminA))
      .send({ version, reason: 'Yanlış kayıt' });
  const undo = (id: number, version: number, token = adminA) =>
    request(app.getHttpServer())
      .post(`${history}/${id}/undo`)
      .set(auth(token))
      .send({ version, reason: 'Düzeltmeyi geri al' });
  const payload = (date = '2026-10-23') => ({
    ...refs,
    requestId: randomUUID(),
    productionDate: date,
    quantity: 100,
  });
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
    const fixture = async (token: string) => {
      const ids: Record<string, number> = {};
      for (const [route, field, body] of [
        ['production-lines', 'productionLineId', { name: 'Bant A' }],
        ['workers', 'workerId', { name: 'Ali' }],
        ['operations', 'operationId', { name: 'Dikim' }],
        [
          'time-slots',
          'timeSlotId',
          { name: 'Gece', startTime: '22:00', endTime: '06:00' },
        ],
        ['products', 'productId', { name: 'Tişört', code: 'T01' }],
      ] as const) {
        const result = await request(app.getHttpServer())
          .post(`/company/${route}`)
          .set(auth(token))
          .send(body)
          .expect(201);
        ids[field] = result.body.id;
      }
      return ids;
    };
    refs = await fixture(adminA);
    foreign = await fixture(adminB);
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

  const daily = (date: string, token = adminA) =>
    request(app.getHttpServer())
      .get('/company/reports/daily')
      .set(auth(token))
      .query({ date });

  it('requires a valid date, authenticated company role and rejects tenant overrides', async () => {
    await request(app.getHttpServer())
      .get('/company/reports/daily')
      .query({ date: '2030-01-01' })
      .expect(401);
    await daily('2030-01-01', system).expect(403);
    await request(app.getHttpServer())
      .get('/company/reports/daily')
      .set(auth(adminA))
      .expect(400);
    for (const date of [
      '2030-02-30',
      '2030-1-1',
      '2030-01-01T00:00:00Z',
      'abc',
    ])
      await daily(date).expect(400);
    await request(app.getHttpServer())
      .get('/company/reports/daily')
      .set(auth(adminA))
      .query({ date: '2030-01-01', companyId: companyB.id })
      .expect(400);
    const empty = await daily('2030-01-01', employer).expect(200);
    expect(empty.body).toEqual({
      date: '2030-01-01',
      companyId: companyA.id,
      recordCount: 0,
      productionLineCount: 0,
      workerCount: 0,
      operationCount: 0,
      productCount: 0,
      operationQuantity: 0,
      finishedQuantity: 0,
      unclassifiedRecordCount: 0,
      unclassifiedOperationQuantity: 0,
      completionCoverage: 'complete',
    });
    await daily('2028-02-29').expect(200);
  });

  it('separates operation totals and completions using historical snapshots and one tenant/day', async () => {
    await request(app.getHttpServer())
      .patch(`/company/products/${refs.productId}`)
      .set(auth(adminA))
      .send({ finalOperationId: refs.operationId })
      .expect(200);
    const cut = await request(app.getHttpServer())
      .post('/company/operations')
      .set(auth(adminA))
      .send({ name: 'Kesim' })
      .expect(201);
    const unknown = await request(app.getHttpServer())
      .post('/company/products')
      .set(auth(adminA))
      .send({ name: 'Son operasyonu belirsiz' })
      .expect(201);
    const finish = await create(payload('2030-01-01')).expect(201);
    const cutting = await create({
      ...payload('2030-01-01'),
      operationId: cut.body.id,
    }).expect(201);
    await create({
      ...payload('2030-01-01'),
      productId: unknown.body.id,
      quantity: 30,
    }).expect(201);
    // Legacy snapshots with a missing field have the same incomplete-coverage semantics as null.
    await db
      .getRepository(ProductionRecord)
      .createQueryBuilder()
      .update()
      .set({
        definitionSnapshot: () =>
          `definition_snapshot #- '{product,finalOperationId}'`,
      })
      .where('company_id = :companyId AND product_id = :productId', {
        companyId: companyA.id,
        productId: unknown.body.id,
      })
      .execute();
    await create(
      { ...payload('2030-01-01'), ...foreign, quantity: 1000 },
      adminB,
    ).expect(201);
    await create({ ...payload('2030-01-02'), quantity: 700 }).expect(201);
    const deleted = await create({
      ...payload('2030-01-01'),
      productId: unknown.body.id,
      operationId: cut.body.id,
      quantity: 999,
    }).expect(201);
    await remove(deleted.body.record.id, 1).expect(200);
    await request(app.getHttpServer())
      .patch(`/company/products/${refs.productId}`)
      .set(auth(adminA))
      .send({ finalOperationId: cut.body.id })
      .expect(200);
    await db
      .getRepository(Operation)
      .update({ id: refs.operationId }, { isActive: false });
    const report = await daily('2030-01-01').expect(200);
    expect(report.body).toEqual({
      date: '2030-01-01',
      companyId: companyA.id,
      recordCount: 3,
      productionLineCount: 1,
      workerCount: 1,
      operationCount: 2,
      productCount: 2,
      operationQuantity: 230,
      finishedQuantity: 100,
      unclassifiedRecordCount: 1,
      unclassifiedOperationQuantity: 30,
      completionCoverage: 'partial',
    });
    const employee = await daily('2030-01-01', employer).expect(200);
    expect(employee.body).toEqual(report.body);
    const rows = await db
      .getRepository(ProductionRecord)
      .findBy({ companyId: companyA.id, productionDate: '2030-01-01' });
    expect(report.body).toMatchObject(productionCounts(rows));
    const foreignReport = await daily('2030-01-01', adminB).expect(200);
    expect(foreignReport.body.operationQuantity).toBe(1000);
    const corrected = await update(finish.body.record.id, {
      version: 1,
      quantity: 120,
      reason: 'Tekrar sayım',
    }).expect(200);
    expect((await daily('2030-01-01').expect(200)).body.finishedQuantity).toBe(
      120,
    );
    await undo(corrected.body.auditId, 2).expect(200);
    expect((await daily('2030-01-01').expect(200)).body.finishedQuantity).toBe(
      100,
    );
    await remove(cutting.body.record.id, 1).expect(200);
    expect((await daily('2030-01-01').expect(200)).body.operationQuantity).toBe(
      130,
    );
  });

  it('keeps zero quantities in record counts while reporting complete coverage on classified records', async () => {
    await db
      .getRepository(Operation)
      .update({ id: refs.operationId }, { isActive: true });
    await request(app.getHttpServer())
      .patch(`/company/products/${refs.productId}`)
      .set(auth(adminA))
      .send({ finalOperationId: refs.operationId })
      .expect(200);
    await create({ ...payload('2030-02-01'), quantity: 0 }).expect(201);
    const result = await daily('2030-02-01').expect(200);
    expect(result.body).toMatchObject({
      recordCount: 1,
      operationQuantity: 0,
      finishedQuantity: 0,
      unclassifiedRecordCount: 0,
      completionCoverage: 'complete',
    });
  });
  it('groups all four dimensions, paginates, filters, and exports scoped CSV safely', async () => {
    const base = { dateFrom: '2030-01-01', dateTo: '2030-01-02' };
    const grouped = (query: object, token = adminA) =>
      request(app.getHttpServer())
        .get('/company/reports/grouped')
        .set(auth(token))
        .query({ ...base, groupBy: 'product', ...query });
    for (const groupBy of [
      'productionLine',
      'worker',
      'product',
      'operation',
    ]) {
      const result = await grouped({ groupBy }, employer).expect(200);
      expect(
        result.body.items.reduce(
          (sum: number, row: { operationQuantity: number }) =>
            sum + row.operationQuantity,
          0,
        ),
      ).toBe(830);
      expect(
        result.body.items.reduce(
          (sum: number, row: { finishedQuantity: number }) =>
            sum + row.finishedQuantity,
          0,
        ),
      ).toBe(800);
    }
    const page1 = await grouped({ limit: 1, page: 1 }).expect(200);
    const page2 = await grouped({ limit: 1, page: 2 }).expect(200);
    expect(page1.body.hasMore).toBe(true);
    expect(page2.body.hasMore).toBe(false);
    expect(page1.body.items[0].id).not.toBe(page2.body.items[0].id);
    expect(
      (await grouped({ productId: refs.productId }).expect(200)).body.items[0]
        .operationQuantity,
    ).toBe(800);
    expect(
      (await grouped({ productId: foreign.productId }).expect(200)).body.items,
    ).toEqual([]);
    await grouped({}, system).expect(403);
    await grouped({ companyId: companyB.id }).expect(400);
    await grouped({ groupBy: 'invalid' }).expect(400);
    await grouped({ dateFrom: '2031-01-01' }).expect(400);
    await grouped({ dateTo: '2032-01-01' }).expect(400);
    await request(app.getHttpServer())
      .patch(`/company/products/${refs.productId}`)
      .set(auth(adminA))
      .send({ name: '=1+1' })
      .expect(200);
    const csv = await request(app.getHttpServer())
      .get('/company/reports/export')
      .set(auth(adminA))
      .query({ ...base, groupBy: 'product' })
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('attachment;');
    expect(csv.text).toContain('"\'=1+1"');
    expect(csv.text).toContain('Bitmiş ürün adedi');
    expect(csv.text).not.toContain('1000');
    await request(app.getHttpServer())
      .get('/company/reports/export')
      .set(auth(adminA))
      .query({ ...base, groupBy: 'product', page: 2 })
      .expect(400);
  });
});
