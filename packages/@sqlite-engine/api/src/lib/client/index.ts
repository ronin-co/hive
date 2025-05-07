import type { api } from '@/index';
import { hc } from 'hono/client';

export const apiClient = hc<typeof api>;
