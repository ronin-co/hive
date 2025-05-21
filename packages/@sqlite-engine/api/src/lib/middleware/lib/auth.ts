import { factory } from '@/lib/factory';
import { type ResourceDescriptor, validateAccess } from '@sqlite-engine/sdk';

interface AuthMiddlewareConfig {
  /**
   * Descriptor of the Resource that access is being validated for.
   */
  resource: ResourceDescriptor | null;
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
