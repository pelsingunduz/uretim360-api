import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hashToken } from '../../../common/security/token';
import { LoginLimit } from '../entities/login-limit.entity';

@Injectable()
export class LoginLimitService {
  private readonly maxAttempts = 20;
  private readonly windowMs = 15 * 60 * 1000;

  constructor(private readonly dataSource: DataSource) {}

  async consume(ip: string): Promise<{ allowed: boolean; retryAfter: number }> {
    // Veritabanı kilidi aynı IP'nin eşzamanlı isteklerini sıraya koyar.
    return this.dataSource.transaction(async (manager) => {
      const key = hashToken(ip);
      await manager
        .createQueryBuilder()
        .insert()
        .into(LoginLimit)
        .values({
          key,
          attempts: 0,
          resetsAt: new Date(Date.now() + this.windowMs),
        })
        .orIgnore()
        .execute();

      const limits = manager.getRepository(LoginLimit);
      const limit = await limits.findOneOrFail({
        where: { key },
        lock: { mode: 'pessimistic_write' },
      });
      const now = Date.now();
      if (limit.resetsAt.getTime() <= now) {
        limit.attempts = 0;
        limit.resetsAt = new Date(now + this.windowMs);
      }
      limit.attempts = Math.min(limit.attempts + 1, this.maxAttempts + 1);
      await limits.save(limit);
      return {
        allowed: limit.attempts <= this.maxAttempts,
        retryAfter: Math.max(
          1,
          Math.ceil((limit.resetsAt.getTime() - now) / 1000),
        ),
      };
    });
  }

  // Başarılı bir giriş/şifre işleminden sonra o isteğin harcadığı hakkı iade
  // eder. Böylece limit yalnızca başarısız denemeleri sayar: aynı fabrika
  // ağından (tek dış IP) sabah giriş yapan çok sayıda çalışan kilitlenmez,
  // şifre deneyen biri ise 20 hatadan sonra yine durdurulur.
  async refund(ip: string): Promise<void> {
    await this.dataSource
      .createQueryBuilder()
      .update(LoginLimit)
      .set({ attempts: () => 'GREATEST(attempts - 1, 0)' })
      .where('key = :key', { key: hashToken(ip) })
      .andWhere('resets_at > CURRENT_TIMESTAMP')
      .execute();
  }
}
