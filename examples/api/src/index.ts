import { apiClient } from '@sqlite-engine/api';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Server } from '@sqlite-engine/server';
import { Engine } from 'sqlite-engine';

const engine = new Engine({
  storage: new MemoryStorage({
    driver: new BunDriver(),
  }),
});

// Create a new Server instance.
const server = new Server({
  storage: engine.storage,
  port: 3001,
});

server.start();

// List all top-level Resources.
await fetch('http://localhost:3001/resources')
  .then((res) => res.json())
  .then((res) => res.data);

const client = apiClient('http://localhost:3001');

// List all top-level Resources.
await client.resources
  .$get()
  .then((res) => res.json())
  .then((res) => res.data);
