import { hc } from 'hono/client';
import type { api } from '@/index';

export const apiClient = hc<typeof api>;
