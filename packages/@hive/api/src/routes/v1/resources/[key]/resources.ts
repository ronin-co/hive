import type { DatabaseMetadata } from '@hive/sdk/database';
import { InvalidSelectorError } from '@hive/sdk/errors';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/response';

export const GetResourceResources = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    if (!['namespace', 'database'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const resources = await c.env.storage.list({
      parent: selector as Selector<'namespace' | 'database'>,
    });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      resources: Array<DatabaseMetadata | NamespaceMetadata>;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        resources,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
