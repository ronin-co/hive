import type { DatabaseMetadata } from '@hive/sdk/database';
import { InvalidSelectorError } from '@hive/sdk/errors';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';

export const GetResources = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const selector = c.get('resource')!;

    if (!['namespace', 'database'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    startTime(c, 'storage');

    const resources = await c.env.storage.list({
      parent: selector as Selector<'namespace' | 'database'>,
    });

    endTime(c, 'storage');

    return c.json(
      {
        data: {
          resource: {
            key: selector.key,
          },
          resources: resources as
            | Array<DatabaseMetadata | NamespaceMetadata>
            | Array<DatabaseMetadata>,
        },
        error: null,
      },
      200,
    );
  },
);
