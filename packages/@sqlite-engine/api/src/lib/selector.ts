import type { SerializedSelector } from '@sqlite-engine/sdk';
import { z } from 'zod';

export const SerializedSelectorSchema: z.ZodType<SerializedSelector> = z.lazy(() =>
  z.object({
    type: z.union([z.literal('database'), z.literal('snapshot'), z.literal('branch')]),
    id: z.string(),
    parent: z.lazy(() => SerializedSelectorSchema).nullable(),
  }),
);
