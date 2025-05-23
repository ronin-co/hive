import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { S3Storage } from '@sqlite-engine/s3-storage';
import { Engine } from 'sqlite-engine';

/**
 * AWS S3:
 *
 * S3_HOST=https://my-bucket.s3.us-east-1.amazonaws.com
 * S3_BUCKET=my-bucket
 * S3_ACCESS_KEY_ID=my-access-key-id
 * S3_SECRET_ACCESS_KEY=my-secret-access-key
 *
 * Google Cloud Storage:
 *
 * S3_HOST=https://storage.googleapis.com/my-bucket
 * S3_BUCKET=my-bucket
 * S3_ACCESS_KEY_ID=my-access-key-id
 * S3_SECRET_ACCESS_KEY=my-secret-access-key
 *
 * Cloudflare R2:
 *
 * S3_HOST=https://<account-id>.r2.cloudflarestorage.com/my-bucket
 * S3_BUCKET=my-bucket
 * S3_ACCESS_KEY_ID=my-access-key-id
 * S3_SECRET_ACCESS_KEY=my-secret-access-key
 */

const logger = new ConsoleLogger();

const engine = await new Engine({
  storage: new S3Storage({
    driver: new BunDriver(),
    logger,
    s3: {
      host: process.env.S3_HOST!,
      bucket: process.env.S3_BUCKET!,
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },

    // Synchronize pending modifications to S3 every 15 minutes.
    maxUnsyncedDuration: 15 * 60 * 1000,

    // Safely synchronize bursts every 100 modifications.
    maxUnsyncedModifications: 100,
  }),
}).start();

process.on('SIGINT', async () => {
  await engine.stop();
  process.exit(0);
});
