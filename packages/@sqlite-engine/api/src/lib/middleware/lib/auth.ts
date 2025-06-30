import { type Selector, validateAccess } from '@sqlite-engine/sdk';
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
    // If no `Validator`s are configured, skip authentication.
    if (!c.env.validators || c.env.validators.length === 0) return next();

    // Extract the provided Credentials from the request headers.
    const credentials = c.req.header('Authorization')?.replace('Bearer ', '') ?? null;

    // Perform access validation.
    await validateAccess(credentials, resource, c.env.validators);

    await next();
  });
