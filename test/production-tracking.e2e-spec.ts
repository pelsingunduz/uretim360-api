import { ProductionModule } from '../src/modules/production/production.module';
import { ProductionRecord } from '../src/modules/production/entities/production-record.entity';
import { ProductionAudit } from '../src/modules/production/entities/production-audit.entity';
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
integration('Production tracking with PostgreSQL', () => {
  let app: INestApplication;
  let db: DataSource;
  let control: DataSource;
  let companyA: Company;
  let companyB: Company;
  let adminA: string;
  let adminB: string;
  let employer: string;
  let system: string;
  const schema = `tracking_test_${randomUUID().replaceAll('-', '')}`;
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

  it('enforces roles, tenant boundaries, valid calendar dates and server-owned fields', async () => {
    await request(app.getHttpServer()).get(endpoint).expect(401);
    await create(payload(), system).expect(403);
    for (const bad of [
      { companyId: companyB.id },
      { createdById: 1 },
      { quantity: -1 },
      { quantity: 0.5 },
      { quantity: null },
      { productionDate: '2026-02-30' },
      { productionDate: '2026-10-23T00:00:00Z' },
      { requestId: 'abc' },
    ])
      await create({ ...payload(), ...bad }).expect(400);
    for (const field of Object.keys(foreign))
      await create({ ...payload(), [field]: foreign[field] }).expect(400);
    const result = await create(payload()).expect(201);
    const { id } = result.body.record;
    expect(result.body.record.companyId).toBe(companyA.id);
    expect(result.body.record.definitionSnapshot.timeSlot.crossesMidnight).toBe(
      true,
    );
    expect(result.body.record).not.toHaveProperty('createRequestHash');
    await update(
      id,
      { version: 1, quantity: 50, reason: 'Düzeltme' },
      employer,
    ).expect(403);
    await request(app.getHttpServer())
      .delete(`${endpoint}/${id}`)
      .set(auth(employer))
      .send({ version: 1, reason: 'Sil' })
      .expect(403);
    await undo(result.body.auditId, 1, employer).expect(403);
    await request(app.getHttpServer())
      .get(history)
      .set(auth(employer))
      .expect(403);
    await request(app.getHttpServer())
      .get(`${endpoint}/${id}`)
      .set(auth(adminB))
      .expect(404);
    await update(
      id,
      { version: 1, quantity: 90, reason: 'Başka şirket' },
      adminB,
    ).expect(404);
    await undo(result.body.auditId, 1, adminB).expect(404);
    await request(app.getHttpServer())
      .get(`${history}/${result.body.auditId}`)
      .set(auth(adminB))
      .expect(404);
    const otherHistory = await request(app.getHttpServer())
      .get(history)
      .set(auth(adminB))
      .expect(200);
    expect(otherHistory.body.total).toBe(0);
    await expect(
      db
        .getRepository(ProductionRecord)
        .update({ id }, { productId: foreign.productId }),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
  });

  it('handles concurrent retries once and rejects duplicate combinations or reused keys', async () => {
    const body = payload('2026-10-24');
    const results = await Promise.all([
      create(body),
      create(body),
      create(body),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(results.map((r) => r.body.record.id)).size).toBe(1);
    expect(results.filter((r) => r.body.replayed)).toHaveLength(2);
    const id = results[0].body.record.id;
    expect(
      await db.getRepository(ProductionAudit).countBy({ recordId: id }),
    ).toBe(1);
    await create({ ...body, requestId: randomUUID() }).expect(409);
    await create({ ...body, quantity: 5 }).expect(409);
    await create(body, adminA).expect(409);
    await update(id, {
      version: 1,
      quantity: 120,
      reason: 'Sayım düzeltmesi',
    }).expect(200);
    const replay = await create(body).expect(201);
    expect(replay.body.record.quantity).toBe(120);
  });

  it('protects concurrent corrections and records before/after state atomically', async () => {
    const created = await create(payload('2026-10-25')).expect(201);
    const id = created.body.record.id;
    const attempts = await Promise.all([
      update(id, { version: 1, quantity: 110, reason: 'Birinci' }),
      update(id, { version: 1, quantity: 120, reason: 'İkinci' }),
    ]);
    expect(attempts.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
    await update(id, { version: 2, quantity: null, reason: 'Hatalı' }).expect(
      400,
    );
    await update(id, { version: 2, reason: 'Değişiklik yok' }).expect(400);
    await update(id, { version: 2, quantity: 50 }).expect(400);
    const historyResult = await request(app.getHttpServer())
      .get(history)
      .set(auth(adminA))
      .query({ recordId: id })
      .expect(200);
    expect(historyResult.body.total).toBe(2);
    const event = historyResult.body.items[0];
    expect(event.beforeState.quantity).toBe(100);
    expect(event.afterState.version).toBe(2);
    expect(event.canUndo).toBe(true);
    await undo(created.body.auditId, 2).expect(409);
    const reverted = await undo(event.id, 2).expect(200);
    expect(reverted.body.record.quantity).toBe(100);
    expect(reverted.body.record.version).toBe(3);
    await undo(event.id, 3).expect(409);
    await undo(reverted.body.auditId, 3).expect(409);
    const detail = await request(app.getHttpServer())
      .get(`${history}/${event.id}`)
      .set(auth(adminA))
      .expect(200);
    expect(detail.body.undoneByEventId).toBe(reverted.body.auditId);
    expect(detail.body.canUndo).toBe(false);
  });

  it('soft deletes, restores deletions, rejects restore collisions and expired undo', async () => {
    const body = payload('2026-10-26');
    const created = await create(body).expect(201);
    const id = created.body.record.id;
    const deleted = await remove(id, 1).expect(200);
    expect(deleted.body.record.deletedAt).toBeTruthy();
    await request(app.getHttpServer())
      .get(`${endpoint}/${id}`)
      .set(auth(employer))
      .expect(404);
    await request(app.getHttpServer())
      .get(endpoint)
      .set(auth(employer))
      .query({ includeDeleted: true })
      .expect(403);
    await update(id, { version: 2, quantity: 0, reason: 'Hatalı' }).expect(409);
    await create(body).expect(409);
    await undo(deleted.body.auditId, 2).expect(200);
    const deletedAgain = await remove(id, 3).expect(200);
    const replacement = await create({
      ...body,
      requestId: randomUUID(),
    }).expect(201);
    const count = await db
      .getRepository(ProductionAudit)
      .countBy({ recordId: id });
    await undo(deletedAgain.body.auditId, 4).expect(409);
    expect(
      await db.getRepository(ProductionAudit).countBy({ recordId: id }),
    ).toBe(count);
    expect(
      (await db.getRepository(ProductionRecord).findOneByOrFail({ id }))
        .version,
    ).toBe(4);
    await undo(replacement.body.auditId, 1).expect(200);
    await undo(deletedAgain.body.auditId, 4).expect(200);
    const expiring = await create(payload('2026-10-27')).expect(201);
    await db
      .getRepository(ProductionAudit)
      .update(
        { id: expiring.body.auditId },
        { undoUntil: new Date(Date.now() - 1000) },
      );
    await undo(expiring.body.auditId, 1).expect(409);
  });

  it('rolls back conflicting corrections and isolates identical request IDs between companies', async () => {
    const first = await create(payload('2026-11-01')).expect(201);
    const second = await create(payload('2026-11-02')).expect(201);
    await update(second.body.record.id, {
      version: 1,
      productionDate: '2026-11-01',
      reason: 'Çakışma',
    }).expect(409);
    const unchanged = await db
      .getRepository(ProductionRecord)
      .findOneByOrFail({ id: second.body.record.id });
    expect(unchanged.version).toBe(1);
    expect(unchanged.productionDate).toBe('2026-11-02');
    expect(
      await db
        .getRepository(ProductionAudit)
        .countBy({ recordId: second.body.record.id }),
    ).toBe(1);
    const body = { ...payload('2026-11-03'), requestId: randomUUID() };
    await create(body).expect(201);
    const other = await create({ ...body, ...foreign }, adminB).expect(201);
    expect(other.body.record.companyId).toBe(companyB.id);
    const changed = await update(first.body.record.id, {
      version: 1,
      productId: foreign.productId,
      reason: 'Yabancı tanım',
    }).expect(400);
    expect(changed.body.statusCode).toBe(400);
    await expect(
      db
        .getRepository(ProductionRecord)
        .update({ id: first.body.record.id }, { quantity: -1 }),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
  });

  it('validates product completion operations and preserves each production snapshot', async () => {
    const productRoute = `/company/products/${refs.productId}`;
    for (const value of [0, -1, '1', 1.5])
      await request(app.getHttpServer())
        .patch(productRoute)
        .set(auth(adminA))
        .send({ finalOperationId: value })
        .expect(400);
    await request(app.getHttpServer())
      .patch(productRoute)
      .set(auth(employer))
      .send({ finalOperationId: refs.operationId })
      .expect(403);
    await request(app.getHttpServer())
      .patch(productRoute)
      .set(auth(adminA))
      .send({ finalOperationId: foreign.operationId })
      .expect(400);
    const spare = await request(app.getHttpServer())
      .post('/company/operations')
      .set(auth(adminA))
      .send({ name: 'Paketleme' })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/company/operations/${spare.body.id}/status`)
      .set(auth(adminA))
      .send({ isActive: false })
      .expect(200);
    await request(app.getHttpServer())
      .patch(productRoute)
      .set(auth(adminA))
      .send({ finalOperationId: spare.body.id })
      .expect(400);
    await request(app.getHttpServer())
      .patch(productRoute)
      .set(auth(adminA))
      .send({ finalOperationId: refs.operationId })
      .expect(200);
    const created = await create(payload('2026-12-01')).expect(201);
    expect(
      created.body.record.definitionSnapshot.product.finalOperationId,
    ).toBe(refs.operationId);
    await request(app.getHttpServer())
      .patch(productRoute)
      .set(auth(adminA))
      .send({ finalOperationId: null })
      .expect(200);
    const corrected = await update(created.body.record.id, {
      version: 1,
      quantity: 120,
      reason: 'Tekrar sayım',
    }).expect(200);
    expect(
      corrected.body.record.definitionSnapshot.product.finalOperationId,
    ).toBe(refs.operationId);
    const newer = await create(payload('2026-12-02')).expect(201);
    expect(
      newer.body.record.definitionSnapshot.product.finalOperationId,
    ).toBeNull();
    const { Product } =
      await import('../src/modules/products/entities/product.entity');
    await expect(
      db
        .getRepository(Product)
        .update(
          { id: refs.productId },
          { finalOperationId: foreign.operationId },
        ),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
    await request(app.getHttpServer())
      .post('/company/products')
      .set(auth(adminA))
      .send({ name: 'Tamamlanan ürün', finalOperationId: refs.operationId })
      .expect(201);
  });

  it('keeps historical names, permits quantity corrections on inactive definitions and filters snapshots', async () => {
    const created = await create(payload('2026-10-28')).expect(201);
    await request(app.getHttpServer())
      .patch(`/company/products/${refs.productId}`)
      .set(auth(adminA))
      .send({ name: 'Yeni ad' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/company/products/${refs.productId}/status`)
      .set(auth(adminA))
      .send({ isActive: false })
      .expect(200);
    await create(payload('2026-10-29')).expect(400);
    const corrected = await update(created.body.record.id, {
      version: 1,
      quantity: 0,
      reason: 'Sayım sıfır',
    }).expect(200);
    expect(corrected.body.record.definitionSnapshot.product.name).toBe(
      'Tişört',
    );
    const list = await request(app.getHttpServer())
      .get(endpoint)
      .set(auth(employer))
      .query({
        dateFrom: '2026-10-28',
        dateTo: '2026-10-28',
        search: 'Tişört',
        productId: refs.productId,
        limit: 1,
      })
      .expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].quantity).toBe(0);
    await request(app.getHttpServer())
      .get(endpoint)
      .set(auth(adminA))
      .query({ dateFrom: '2026-10-29', dateTo: '2026-10-28' })
      .expect(400);
    await request(app.getHttpServer())
      .get(endpoint)
      .set(auth(adminA))
      .query({ companyId: companyB.id })
      .expect(400);
    await request(app.getHttpServer())
      .get(endpoint)
      .set(auth(adminA))
      .query({ includeDeleted: 'yes' })
      .expect(400);
  });
});
