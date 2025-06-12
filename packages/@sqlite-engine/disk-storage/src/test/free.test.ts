import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Resource, SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';

describe('DiskStorage', () => {
  test('free(Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `storage.free(selector)` resolves.
      await storage.free(selector);

      // Ensure that the Resource still exists.
      expect(storage.has(selector)).resolves.toBe(true);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('free(Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Ensure that `storage.free(selector)` resolves.
      await storage.free(selector);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('free(Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `storage.free(resource)` resolves.
      await storage.free(resource);

      // Ensure that the Resource still exists.
      expect(storage.has(resource)).resolves.toBe(true);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('free(Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `storage.free(resource)` resolves.
      await storage.free(resource);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });
});
