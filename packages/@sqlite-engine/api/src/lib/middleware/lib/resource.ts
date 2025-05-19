import { factory } from '@/lib/factory';
import { Selector } from '@sqlite-engine/sdk';

/**
 * Middleware to use for extracting a `Selector` from a `key` contained in the
 * request path.
 */
export const resource = () =>
  factory.createMiddleware(async (c, next) => {
    // Extract the `key` from the request path.
    const key = c.req.param('key');

    // If the path contains a `key`, create a `Selector` instance from it.
    const selector = key ? Selector.fromKey(key) : null;

    // Add the `Selector` to the request context.
    c.set('resource', selector);

    await next();
  });
