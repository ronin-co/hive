import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { S3Storage } from '@sqlite-engine/s3-storage';
import { Server } from '@sqlite-engine/server';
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
  logger,
  storage: new S3Storage({
    logger,
    driver: new BunDriver(),
    s3: {
      host: process.env.S3_HOST!,
      bucket: process.env.S3_BUCKET!,
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  }),
}).start();

const server = new Server({
  storage: engine.storage,
});

server.start();

process.on('SIGINT', async () => {
  await engine.stop();
  server.stop();

  process.exit(0);
});
