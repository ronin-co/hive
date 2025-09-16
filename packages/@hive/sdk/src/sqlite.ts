import type { Statement } from '@/transaction';

export const SQLITE_HEADER = new Uint8Array([
  83, 81, 76, 105, 116, 101, 32, 102, 111, 114, 109, 97, 116, 32, 51, 0, 16, 0, 1, 1, 12,
  64, 32, 32, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 4, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 46, 110, 186, 13, 0, 0, 0, 0,
  15, 244, 0, 15, 195,
]);

export const SQLITE_FIXTURE = (() => {
  const buffer = new Uint8Array(8192);
  buffer.set(SQLITE_HEADER, 0);

  return buffer;
})();

export const COMPCATED_SQLITE_HEADER = new Uint8Array([
  83, 81, 76, 105, 116, 101, 32, 102, 111, 114, 109, 97, 116, 32, 51, 0, 16, 0, 1, 1, 12,
  64, 32, 32, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 46, 141, 248, 13, 0, 0, 0, 0,
  15, 244, 0, 0, 0,
]);

export const COMPCATED_SQLITE_FIXTURE = (() => {
  const buffer = new Uint8Array(4096);
  buffer.set(COMPCATED_SQLITE_HEADER, 0);

  return buffer;
})();

export const SENSIBLE_DEFAULTS: Array<Statement> = [
  {
    sql: 'PRAGMA journal_mode = WAL;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA synchronous = NORMAL;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA busy_timeout = 5000;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA cache_size = -20000;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA foreign_keys = ON;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA auto_vacuum = INCREMENTAL;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA temp_store = MEMORY;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA mmap_size = 2147483648;',
    params: null,
    method: 'run',
  },
  {
    sql: 'PRAGMA page_size = 8192;',
    params: null,
    method: 'run',
  },
];
