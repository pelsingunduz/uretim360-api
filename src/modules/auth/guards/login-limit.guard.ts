import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { LoginLimitService } from '../services/login-limit.service';

@Injectable()
export class LoginLimitGuard implements CanActivate {
  constructor(private readonly limits: LoginLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const result = await this.limits.consume(
      request.ip ?? request.socket.remoteAddress ?? 'unknown',
    );
    if (!result.allowed) {
      http.getResponse<Response>().setHeader('Retry-After', result.retryAfter);
      throw new HttpException(
        'Çok fazla giriş denemesi. Daha sonra tekrar deneyin.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
