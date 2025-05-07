import { readFile } from 'node:fs/promises';

export * from './lib/storage.ts';

export const ARTIFICAL_DELAY = 'GITHUB_ACTIONS' in process.env ? 50 : 10;

export const SQLITE_SAMPLE_FIXTURE = await readFile(
  new URL('./fixtures/sample.sqlite', import.meta.url),
);
