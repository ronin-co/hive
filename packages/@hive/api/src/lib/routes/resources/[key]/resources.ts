import { InvalidSelectorError, type Selector } from '@hive/sdk';
import { endTime, startTime } from 'hono/timing';
import { auth } from '@/lib/middleware';
import type { ApiResponse } from '@/lib/response';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';

export const ListChildResources = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    if (!['namespace', 'database'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const resources = await c.env.storage
      .list({
        parent: selector as Selector<'namespace' | 'database'>,
      })
      .then((res) => res.map(({ key }) => key));

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      resources: Array<Selector['key']>;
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
