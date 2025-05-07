import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { S3Storage } from '@sqlite-engine/s3-storage';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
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
});

await engine.create({ type: 'database', id: crypto.randomUUID() });

process.on('SIGINT', async () => {
  await engine.stop();

  process.exit(0);
});
