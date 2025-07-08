import type { Selector } from '@sqlite-engine/sdk';
import { factory } from '@/lib/factory';

interface AuthMiddlewareConfig {
  /**
   * `Selector` object for the Resource that is being accessed or `null` if
   * root-level access is required.
   */
  resource: Selector | null;
}

/**
 * Middleware to use for validating access to a Resource.
 */
export const auth = ({ resource }: AuthMiddlewareConfig) =>
  factory.createMiddleware(async (c, next) => {
    // If no Auth instances are configured, proceed.
    if (!c.env.auth) return next();

    // Extract the token from the request headers.
    const token = c.req.header('Authorization')?.replace('Bearer ', '') ?? null;

    // Validate access to the Resource.
    await c.env.auth.validate(resource, token);

    await next();
  });
