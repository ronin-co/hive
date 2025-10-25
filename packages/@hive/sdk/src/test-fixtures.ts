import { Database } from 'bun:sqlite';
import { readFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SQLITE_FIXTURE } from '@/sqlite';

/**
 * Cached compacted SQLite fixture.
 * Generated once per test run to match the current SQLite version.
 */
let COMPACTED_FIXTURE_CACHE: Uint8Array | null = null;

/**
 * Generates a compacted (VACUUMed) SQLite database fixture at runtime.
 * This ensures the fixture matches the SQLite version being tested,
 * avoiding version-specific byte differences in test assertions.
 *
 * The result is cached in memory for the duration of the test run.
 *
 * **Note:** This function currently requires the Bun runtime.
 *
 * @returns A Promise resolving to the compacted database as a Uint8Array.
 */
export const getCompactedFixture = async (): Promise<Uint8Array> => {
  // If cached, return the cached version.
  if (COMPACTED_FIXTURE_CACHE) return COMPACTED_FIXTURE_CACHE;

  // Generate the compacted fixture.
  const db = Database.deserialize(SQLITE_FIXTURE);
  const tmpPath = resolve('.test', `compacted-fixture-${crypto.randomUUID()}.db`);

  try {
    // Use VACUUM to create a compacted version.
    db.run('VACUUM INTO ?;', [tmpPath]);
    db.close();

    // Read the compacted database.
    const compacted = await readFile(tmpPath);
    COMPACTED_FIXTURE_CACHE = new Uint8Array(compacted);

    // Clean up temporary file.
    await unlink(tmpPath).catch(() => {
      // Ignore errors if file doesn't exist
    });

    return COMPACTED_FIXTURE_CACHE;
  } catch (error) {
    // Ensure cleanup on error.
    db.close();
    await unlink(tmpPath).catch(() => {});

    throw error;
  }
};
