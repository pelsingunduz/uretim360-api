/** Isolated local browser acceptance server; never imported by the production app. */
import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import express from 'express';
import { databaseConfig } from '../src/database/database.config';
import { hashPassword } from '../src/common/security/password';
import { AuthModule } from '../src/modules/auth/auth.module';
import { CompaniesModule } from '../src/modules/companies/companies.module';
import { ProductionModule } from '../src/modules/production/production.module';
import { ReportsModule } from '../src/modules/reports/reports.module';
import { NotificationsModule } from '../src/modules/notifications/notifications.module';
import { ProductionLinesModule } from '../src/modules/production-lines/production-lines.module';
import { WorkersModule } from '../src/modules/workers/workers.module';
import { OperationsModule } from '../src/modules/operations/operations.module';
import { TimeSlotsModule } from '../src/modules/time-slots/time-slots.module';
import { ProductsModule } from '../src/modules/products/products.module';
import { Company } from '../src/modules/companies/entities/company.entity';
import { User } from '../src/modules/users/entities/user.entity';
import { UserRole } from '../src/modules/users/enums/user-role.enum';
async function main() {
  if (process.env.RUN_UI_PREVIEW !== '1')
    throw new Error('Yalnızca RUN_UI_PREVIEW=1 ile çalıştırın.');
  const schema = `ui_preview_${randomUUID().replaceAll('-', '')}`;
  const options = databaseConfig((name) => process.env[name]);
  const control = new DataSource({ ...options, entities: [], migrations: [] });
  await control.initialize();
  await control.query(`CREATE SCHEMA "${schema}"`);
  let moduleRef: TestingModule | undefined;
  let previewApp: INestApplication | undefined;
  try {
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
          (
            ({
              NOTIFICATION_WORKER_ENABLED: 'false',
              SMTP_HOST: '127.0.0.1',
              SMTP_PORT: '1025',
              SMTP_SECURE: 'false',
              WEB_URL: 'http://127.0.0.1:5174',
            }) as Record<string, string>
          )[name] ?? process.env[name],
      })
      .compile();
    moduleRef = module;
    const db = module.get(DataSource);
    const companies = db.getRepository(Company);
    const users = db.getRepository(User);
    const companyA = await companies.save(
      companies.create({ name: 'Arayüz Test Atölyesi' }),
    );
    const companyB = await companies.save(
      companies.create({ name: 'Başka Şirket · İzolasyon Kontrolü' }),
    );
    const password = 'UI-demo-password-123!';
    const passwordHash = await hashPassword(password);
    for (const [email, role, companyId, name] of [
      [
        'system@ui.example',
        UserRole.SYSTEM_ADMIN,
        null,
        'Sistem Test Yöneticisi',
      ],
      [
        'admin@ui.example',
        UserRole.COMPANY_ADMIN,
        companyA.id,
        'Şirket Test Yöneticisi',
      ],
      ['employer@ui.example', UserRole.EMPLOYER, companyA.id, 'Test Çalışanı'],
      [
        'other@ui.example',
        UserRole.COMPANY_ADMIN,
        companyB.id,
        'Diğer Şirket Yöneticisi',
      ],
    ] as const)
      await users.save(
        users.create({ email, role, companyId, name, passwordHash }),
      );
    const app = module.createNestApplication();
    previewApp = app;
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.use(express.static(join(process.cwd(), 'frontend', 'dist')));
    await app.listen(5174, '127.0.0.1');
    await writeFile(
      '/tmp/uretim360-ui-preview.json',
      JSON.stringify({ schema, companyA: companyA.id, companyB: companyB.id }),
    );
    process.stdout.write(
      `UI_PREVIEW_READY http://127.0.0.1:5174 schema=${schema}\nTest hesapları: system@ui.example, admin@ui.example, employer@ui.example, other@ui.example\nTest şifresi: ${password}\n`,
    );
    let closing = false;
    const close = async () => {
      if (closing) return;
      closing = true;
      await app.close();
      if (db.isInitialized) await db.destroy();
      await control.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await control.destroy();
      await unlink('/tmp/uretim360-ui-preview.json').catch(() => {});
      process.exit(0);
    };
    process.on('SIGINT', () => void close());
    process.on('SIGTERM', () => void close());
  } catch (error) {
    await previewApp?.close();
    await moduleRef?.close();
    await control.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await control.destroy();
    throw error;
  }
}
void main().catch((error) => {
  process.stderr.write(String(error));
  process.exitCode = 1;
});
