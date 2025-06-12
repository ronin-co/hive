import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { DiskStorage } from '@sqlite-engine/disk-storage';
import { S3Storage } from '@sqlite-engine/s3-storage';
import { Server } from '@sqlite-engine/server';
import { Engine } from 'sqlite-engine';

/**
 * AWS S3:
 *
 * S3_HOST=https://<bucket-name>.s3.<s3-region>.amazonaws.com
 * S3_BUCKET=<bucket-name>
 * S3_ACCESS_KEY_ID=my-access-key-id
 * S3_SECRET_ACCESS_KEY=my-secret-access-key
 *
 * Google Cloud Storage:
 *
 * S3_HOST=https://storage.googleapis.com/<bucket-name>
 * S3_BUCKET=<bucket-name>
 * S3_ACCESS_KEY_ID=my-access-key-id
 * S3_SECRET_ACCESS_KEY=my-secret-access-key
 *
 * Cloudflare R2:
 *
 * S3_HOST=https://<account-id>.r2.cloudflarestorage.com/<bucket-name>
 * S3_BUCKET=<bucket-name>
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
    cache: ({ logger, driver }) =>
      new DiskStorage({
        logger,
        driver,
        dir: '.state',
      }),
  }),
}).start();

const server = new Server({
  storage: engine.storage,
  logger: engine.logger,
});

server.start();

process.on('SIGINT', async () => {
  server.stop();
  await engine.stop();

  process.exit(0);
});
