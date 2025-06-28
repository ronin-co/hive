import { factory } from '@/lib/factory';
import { Operation } from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';

/**
 * Middleware used to log basic information about a request.
 */
export const logging = () =>
  factory.createMiddleware(async (c, next) => {
    const trace = c.get('trace');
    const operation = new Operation({
      trace,
    });

    await next();

    c.env.logger?.info(
      `[server] [${formatDuration(operation.duration)}] [${c.res.status}] ${c.req.method} ${c.req.path}`,
      {
        labels: {
          component_name: 'server',
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  });
