import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';
import type { Selector, SerializedSelector } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';

export const ListChildResources = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  (c) => {
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const resources = new Array<Selector>();

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        selector: SerializedSelector;
        key: string;
      };
      resources: Array<SerializedSelector>;
    }> = {
      data: {
        resource: {
          selector: selector.toJSON(),
          key: selector.key,
        },
        resources,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
