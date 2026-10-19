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
import { Session } from './entities/session.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Session, LoginLimit])],
  controllers: [AuthController],
  providers: [
    AuthService,
    LoginLimitGuard,
    LoginLimitService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
