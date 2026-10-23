import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthGuard } from '../src/modules/auth/guards/auth.guard';
import { Session } from '../src/modules/auth/entities/session.entity';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { HealthController } from '../src/modules/health/health.module';

describe('Health checks', () => {
  it('reports liveness and readiness, and returns 503 on database failure', async () => {
    const query = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DataSource, useValue: { query } },
        { provide: getRepositoryToken(Session), useValue: {} },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }).compile();
    const app = module.createNestApplication();
    await app.init();
    try {
      await request(app.getHttpServer()).get('/health/live').expect(200, { status: 'ok' });
      await request(app.getHttpServer()).get('/health/ready').expect(200, { status: 'ok' });
      query.mockRejectedValueOnce(new Error('private database connection details'));
      const response = await request(app.getHttpServer()).get('/health/ready').expect(503);
      expect(JSON.stringify(response.body)).not.toContain('private');
    } finally {
      await app.close();
    }
  });
});
