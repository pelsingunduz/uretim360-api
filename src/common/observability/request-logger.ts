import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

// Never log URLs, query strings, request bodies, headers or reset/session tokens.
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const requestId = randomUUID();
  const started = performance.now();
  res.setHeader('X-Request-Id', requestId);
  res.once('finish', () => {
    if (req.path.startsWith('/health/')) return;
    process.stdout.write(`${JSON.stringify({
      event: 'http_request', requestId, method: req.method,
      route: (req.route as { path?: string } | undefined)?.path ?? 'unmatched',
      status: res.statusCode, durationMs: Math.round(performance.now() - started),
      timestamp: new Date().toISOString(),
    })}\n`);
  });
  next();
}
