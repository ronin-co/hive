import { formatDuration } from '@hive/sdk/format';
import { Operation } from '@hive/sdk/operation';
import { Selector } from '@hive/sdk/selector';
import { endTime, startTime } from 'hono/timing';
import { factory } from '@/factory';
// Here, we explicitly import the version from the umbrella package.
// This must be removed once packages are deployed individually.
import { version as apiVersion } from '../../../hive/package.json';

/**
 * Middleware to set the API version both on the request context as well as the
 * response headers.
 */
export const version = factory.createMiddleware((c, next) => {
  c.set('api-version', apiVersion);
  c.res.headers.set('X-API-Version', apiVersion);

  return next();
});

interface AuthMiddlewareConfig {
  /**
   * `Selector` object for the Resource that is being accessed or `null` if
   * root-level access is required.
   */
  resource: Selector | null;
}

/**
 * Parse the `token` from a provided `Cookie` header.
 *
 * @param cookie Raw value of the `Cookie` header.
 *
 * @returns Extracted `token` or `null` if no token was found.
 */
export const parseTokenCookie = (cookie: string) => {
  const raw = cookie
    .split('; ')
    .find((cookie) => cookie.startsWith('token='))
    ?.split('=')[1];

  if (!raw) return null;

  return atob(decodeURIComponent(raw)).replace(/"/g, '');
};

/**
 * Middleware to use for validating access to a Resource.
 */
export const auth = ({ resource }: AuthMiddlewareConfig) =>
  factory.createMiddleware(async (c, next) => {
    startTime(c, 'auth');

    // If no `auth` instance is configured, pass through.
    if (!c.env.auth) {
      endTime(c, 'auth');

      return next();
    }

    // Extract the token from the request headers.
    const token =
      c.req.header('Authorization')?.replace('Bearer ', '') ??
      parseTokenCookie(c.req.header('Cookie') ?? '') ??
      null;

    // Validate access to the Resource.
    await c.env.auth.hasAccess(token, resource);

    endTime(c, 'auth');

    await next();
  });

/**
 * Middleware used to log basic information about a request.
 */
export const logging = () =>
  factory.createMiddleware(async (c, next) => {
    startTime(c, 'logging');

    const trace = c.get('trace');
    const operation = new Operation({
      trace,
    });

    await next();

    // Ignore requests to lifecycle endpoints like `/health`.
    if (!['/health'].includes(c.req.path))
      c.env.logger?.info('request processed', {
        module: 'server',
        trace: trace,
        method: c.req.method,
        path: c.req.path,
        dur: formatDuration(operation.duration),
        status: c.res.status.toString(),
      });

    endTime(c, 'logging');
  });

/**
 * Middleware which ensures that every incoming request is assigned
 * a `Trace`.
 */
export const tracing = () =>
  factory.createMiddleware(async (c, next) => {
    startTime(c, 'resolve-trace');

    const trace = c.req.header('X-Trace-Id') ?? crypto.randomUUID();

    c.set('trace', trace);
    c.res.headers.set('X-Trace-Id', trace);

    endTime(c, 'resolve-trace');

    await next();
  });

/**
 * Middleware to use for extracting a `Selector` from a `key` contained in the
 * request path.
 */
export const resource = () =>
  factory.createMiddleware(async (c, next) => {
    startTime(c, 'resolve-resource');

    // Extract the `key` from the request path.
    const key = c.req.param('key');

    // If the path contains a `key`, create a `Selector` instance from it.
    const selector = key ? new Selector(key) : null;

    // Add the `Selector` to the request context.
    c.set('resource', selector);

    endTime(c, 'resolve-resource');

    await next();
  });
