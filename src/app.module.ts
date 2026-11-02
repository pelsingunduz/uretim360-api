import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ProductionModule } from './modules/production/production.module';
import { ProductsModule } from './modules/products/products.module';
import { TimeSlotsModule } from './modules/time-slots/time-slots.module';
import { OperationsModule } from './modules/operations/operations.module';
import { WorkersModule } from './modules/workers/workers.module';
import { ProductionLinesModule } from './modules/production-lines/production-lines.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';

// Ana bağlantı listesi: imports içindeki her modül uygulamanın bir bölümünü kurar.
// Örneğin WorkersModule işçi işlemlerini, AuthModule giriş ve yetki kontrolünü getirir.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    HealthModule,
    ProductionModule,
    ReportsModule,
    NotificationsModule,
    AuthModule,
    CompaniesModule,
    ProductsModule,
    TimeSlotsModule,
    OperationsModule,
    WorkersModule,
    ProductionLinesModule,
  ],
})
export class AppModule {}
