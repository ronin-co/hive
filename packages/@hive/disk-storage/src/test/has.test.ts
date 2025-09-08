import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Selector } from '@hive/sdk/selector';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('has(Database)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      // Assert that `has` resolves `true`.
      expect(await storage.has(selector)).toBe(true);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('has(Database (missing))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `has` resolves `false`.
      expect(await storage.has(selector)).toBe(false);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('has(Namespace)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      // Assert that `has` resolves `true`.
      expect(await storage.has(selector)).toBe(true);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('has(Namespace (missing))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `has` resolves `false`.
      expect(await storage.has(selector)).toBe(false);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
