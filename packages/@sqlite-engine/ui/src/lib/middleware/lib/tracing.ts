import { factory } from '@/lib/factory';

/**
 * Middleware which ensures that every incoming request is assigned
 * a `Trace`.
 */
export const tracing = () =>
  factory.createMiddleware(async (c, next) => {
    const trace = c.req.header('X-Trace-Id') ?? crypto.randomUUID();

    c.set('trace', trace);
    c.res.headers.set('X-Trace-Id', trace);

    await next();
  });
