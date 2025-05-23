import { init } from '@sentry/browser';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { S3Storage } from '@sqlite-engine/s3-storage';
import type { ErrorEvent } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { Engine } from 'sqlite-engine';

const sentry = init({
  dsn: process.env.SENTRY_DSN,
});

const onError = ({ error }: ErrorEvent) => sentry?.captureException(error);

const engine = new Engine({
  onError,
  storage: new S3Storage({
    onError,
    driver: new BunDriver(),
    s3: {
      host: process.env.S3_HOST!,
      bucket: process.env.S3_BUCKET!,
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  }),
});

const server = new Server({
  storage: engine.storage,
  port: 3000,
  onError,
});

server.start();
