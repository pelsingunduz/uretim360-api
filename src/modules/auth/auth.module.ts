import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './guards/auth.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginLimit } from './entities/login-limit.entity';
import { LoginLimitGuard } from './guards/login-limit.guard';
import { LoginLimitService } from './services/login-limit.service';
import { MailModule } from '../mail/mail.module';
import { PasswordController } from './password.controller';
import { AccountSecurityService } from './services/account-security.service';
import { PasswordReset } from './entities/password-reset.entity';
import { Session } from './entities/session.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Session, LoginLimit, PasswordReset]),
    MailModule,
  ],
  controllers: [AuthController, PasswordController],
  providers: [
    AuthService,
    AccountSecurityService,
    LoginLimitGuard,
    LoginLimitService,
    // Bu kayıt AuthGuard kontrolünü uygulama genelinde açar; @Public işaretli yollar istisnadır.
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
