import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { DiskStorage } from '@/index';

describe.only('DiskStorage', () => {
  test('getMetadata(Database)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(storage.getMetadata(selector)).resolves.toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getMetadata(Database (no metadata))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(storage.getMetadata(selector)).resolves.toEqual({
        size: expect.any(Number),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getMetadata(Database (non-existing))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `getMetadata` throws a `ResourceNotFoundError`.
      expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getMetadata(Namespace)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      // Test --------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(storage.getMetadata(selector)).resolves.toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getMetadata(Namespace (no metadata))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(storage.getMetadata(selector)).resolves.toEqual({});
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getMetadata(Namespace (non-existing))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `getMetadata` throws a `ResourceNotFoundError`.
      expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
