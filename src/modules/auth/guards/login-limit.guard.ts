import {
  CallHandler,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { from, Observable, switchMap } from 'rxjs';
import { LoginLimitService } from '../services/login-limit.service';

type LimitedRequest = Request & { loginLimitIp?: string };

export function clientIp(request: Request): string {
  // main.ts'deki trust proxy ayarı sayesinde request.ip vekil arkasında da
  // gerçek istemci adresidir.
  return request.ip ?? request.socket.remoteAddress ?? 'unknown';
}

// Her isteği önceden sayar; böylece eşzamanlı deneme yağmuru da limite takılır.
@Injectable()
export class LoginLimitGuard implements CanActivate {
  constructor(private readonly limits: LoginLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<LimitedRequest>();
    const ip = clientIp(request);
    const result = await this.limits.consume(ip);
    if (!result.allowed) {
      http.getResponse<Response>().setHeader('Retry-After', result.retryAfter);
      throw new HttpException(
        'Çok fazla giriş denemesi. Daha sonra tekrar deneyin.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    request.loginLimitIp = ip;
    return true;
  }
}

// Giriş, şifre değiştirme ve şifre yenileme başarılı olursa sayılan hakkı
// yanıt gönderilmeden önce iade eder. Hata dönen istekler sayılmış kalır.
// forgot-password her zaman aynı genel yanıtı verdiği için bunu kullanmaz;
// orada her istek sayılır (e-posta yağdırmayı sınırlar).
@Injectable()
export class RefundLoginLimitOnSuccess implements NestInterceptor {
  constructor(private readonly limits: LoginLimitService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ip = context.switchToHttp().getRequest<LimitedRequest>().loginLimitIp;
    return next
      .handle()
      .pipe(
        switchMap((body: unknown) =>
          from(
            ip === undefined
              ? Promise.resolve(body)
              : this.limits.refund(ip).then(() => body),
          ),
        ),
      );
  }
}
