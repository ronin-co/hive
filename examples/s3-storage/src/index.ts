import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { ConsoleLogger } from 'hive/console-logger';
import { DiskStorage } from 'hive/disk-storage';
import { S3Storage } from 'hive/s3-storage';
import { Server } from 'hive/server';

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

const hive = await new Hive({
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

const server = await new Server({
  storage: hive.storage,
  logger: hive.logger,
  events: hive.events,
  route: (router) => router.route('/api', api()),
});

server.start();

process.on('SIGINT', async () => {
  server.stop();
  await hive.stop();

  process.exit(0);
});
