import { MailModule } from '../mail/mail.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { SystemCompaniesController } from './system-companies.controller';
import { Company } from './entities/company.entity';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';

@Module({
  imports: [TypeOrmModule.forFeature([Company]), UsersModule, MailModule],
  controllers: [CompaniesController, SystemCompaniesController],
  providers: [CompaniesService],
})
export class CompaniesModule {}
