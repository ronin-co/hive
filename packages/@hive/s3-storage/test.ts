import { BunDriver } from '@hive/bun-driver';
import { S3Storage } from '@/index';

const storage = new S3Storage({
  logger: console,
  driver: new BunDriver(),
  s3: {
    host: 'https://s3.acme.co/state',
    bucket: 'hive-test',
    accessKeyId: crypto.randomUUID(),
    secretAccessKey: crypto.randomUUID(),
  },
});

await storage.start();
console.info('start complete');

await storage.synchronizeIndex(null);
console.info('update index complete');
