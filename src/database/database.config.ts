import { NotificationPreference } from '../modules/notifications/entities/notification-preference.entity';
import { NotificationJob } from '../modules/notifications/entities/notification-job.entity';
import { ProductionRecord } from '../modules/production/entities/production-record.entity';
import { ProductionAudit } from '../modules/production/entities/production-audit.entity';
import { Product } from '../modules/products/entities/product.entity';
import { TimeSlot } from '../modules/time-slots/entities/time-slot.entity';
import { Operation } from '../modules/operations/entities/operation.entity';
import { Worker } from '../modules/workers/entities/worker.entity';
import { ProductionLine } from '../modules/production-lines/entities/production-line.entity';
import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { Company } from '../modules/companies/entities/company.entity';
import { PasswordReset } from '../modules/auth/entities/password-reset.entity';
import { LoginLimit } from '../modules/auth/entities/login-limit.entity';
import { Session } from '../modules/auth/entities/session.entity';
import { User } from '../modules/users/entities/user.entity';

type ReadSetting = (name: string) => string | undefined;

export function databaseConfig(
  read: ReadSetting,
): Extract<DataSourceOptions, { type: 'postgres' }> {
  const required = (name: string): string => {
    const value = read(name);
    if (!value) {
      throw new Error(
        `${name} ortam değişkeni eksik. .env dosyasını kontrol edin.`,
      );
    }
    return value;
  };

  const port = Number(required('POSTGRES_PORT'));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('POSTGRES_PORT 1–65535 arasında bir sayı olmalı.');
  }

  return {
    type: 'postgres',
    host: required('POSTGRES_HOST'),
    port,
    username: required('POSTGRES_USER'),
    password: required('POSTGRES_PASSWORD'),
    database: required('POSTGRES_DB'),
    entities: [
      User,
      Company,
      Session,
      LoginLimit,
      PasswordReset,
      ProductionLine,
      Worker,
      Operation,
      TimeSlot,
      Product,
      ProductionRecord,
      ProductionAudit,
      NotificationPreference,
      NotificationJob,
    ],
    migrations: [join(__dirname, 'migrations', '*.js')],
    // Tablo yapısını uygulama açılışında otomatik değiştirme.
    // Yapı değişiklikleri migrations klasöründeki sıralı dosyalarla, ayrı komutla uygulanır.
    synchronize: false,
    migrationsRun: false,
  };
}
