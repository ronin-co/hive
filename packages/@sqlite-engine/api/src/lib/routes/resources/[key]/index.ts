import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';
import type { SerializedSelector } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';

export const GetResourceDetails = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    await c.env.storage.get(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        selector: SerializedSelector;
        key: string;
      };
    }> = {
      data: {
        resource: {
          selector: selector.toJSON(),
          key: selector.key,
        },
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);

export const DeleteResource = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    await c.env.storage.delete(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{ resource: { selector: SerializedSelector; key: string } }> =
      {
        data: {
          resource: {
            selector: selector.toJSON(),
            key: selector.key,
          },
        },
        error: null,
      };

    return c.json<typeof res>(res);
  },
);
