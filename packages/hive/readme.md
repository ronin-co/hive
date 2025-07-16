<h1>
  <p align="center">Hive</p>
</h1>

<p align="center">
  <a href="https://github.com/ronin-co/hive/actions/workflows/validate.yml">
    <img src="https://img.shields.io/npm/v/hive" alt="NPM Version" >
  </a>
  <a href="https://github.com/ronin-co/hive/actions/workflows/validate.yml">
    <img src="https://github.com/ronin-co/hive/actions/workflows/validate.yml/badge.svg" alt="Validate" />
  </a>
</p>

---

**Hive** (`hive`) allows for seamlessly embedding SQLite-backed databases into modern TypeScript projects.

Its modular architecture and components allow it to scale from small in-memory demos or test scenarios to full-blown replicated and S3-based production setups.

### Features:

- **Pure TypeScript and Web Standards**<br />
  Ships with components to support any runtime ranging from browsers and workers to full-fledged runtimes like Bun, Deno, or Node.

- **Various Storage Implementations**<br />
  Storage implementations including `MemoryStorage`, `DiskStorage`, `S3Storage`, and `RemoteStorage` enable seamless instantiation of Hive instances for testing, synchronized desktop and mobile clients, or globally replicated APIs.

- **Built-in Replication & Sync**<br />
  Keep clients and server replicas in sync with automatic, bidirectional replication.

- **Extensible SDK**<br />
  Well-documented API for building custom components tailored to your specific needs.

- **Lightweight & Performant**<br />
  Optimized for tree-shaking to ship the most minimal bundle size and performance to allow for interacting with databases as soon as possible.


## Contents


- [Installation](#installation)<br />
  Learn how to add `hive` to your project.

- [Usage](#usage)<br />
  Create, query, and manage your first databases.

- [Examples](#examples)<br />
  Interactive examples featuring common setups.

  - [Automatic Snapshots](#automatic-snapshots)
  - [Namespaces](#namespaces)
  - [Server & Auth](#server-auth)
  - [Replication](#replication)
  - [Logging](#logging)
  - [Sentry](#sentry)

- [Components](#components)<br />
  All components `hive` natively ships with.


## Installation

In a project, simply add `hive` as a dependency using your package manager of choice (`bun`, `npm`, ...):

```sh
bun add hive
```

## Usage

This concise example illustrates how to create a new `Hive` instance, create a new database, execute queries, and enable graceful shutdowns.

> [!NOTE]  
> In future versions, a driver will be automatically selected depending on the current runtime.

```ts
import { Hive } from 'hive';
import { MemoryStorage } from 'hive/memory-storage';
import { BunDriver } from 'hive/bun-driver';

// 1. Create a new Hive instance.
const { create, stop } = new Hive({
  storage: ({ events }) =>
    new MemoryStorage({
      events,
      driver: new BunDriver(),
    }),
});

// 2. Create a new Database.
const db = await create(new Database({ name: 'my-database' }));

// 3. Query the Database.
await db.query([
  'CREATE TABLE users (id TEXT PRIMARY KEY, handle TEXT);',
  {
    sql: 'INSERT INTO users (id, handle) VALUES (?, ?);',
    params: [crypto.randomUUID(), 'juri'],
  },
]);

const [{ rows: users }] = await db.query<[{ id: string; handle: string }]>([
  'SELECT * FROM users;',
]);

// Recommended: Shut down gracefully.
process.on('SIGINT', async () => {
  await stop();
  process.exit(0);
});
```

## Components

- [`hive`](/packages/hive)<br />
  Main entry point, exporting the `Hive` class.

  - [`hive/snapshots`](/packages/@hive/snapshots)<br />
    [readme](/packages/@hive/snapshots/readme.md) ⋅ [examples](/packages/@hive/snapshots/readme.md#examples)<br />
    Automatic creation, retiring, and management of snapshots.

- Storage<br />

  - [`hive/memory-storage`](/packages/@hive/memory-storage)<br />
    [readme](/packages/@hive/memory-storage/readme.md) ⋅ [examples](/packages/@hive/memory-storage/readme.md#examples)<br />
    Persist database state in memory, useful for testing or simple scripts.

  - [`hive/disk-storage`](/packages/@hive/disk-storage)<br />
    [readme](/packages/@hive/disk-storage/readme.md) ⋅ [examples](/packages/@hive/disk-storage/readme.md#examples)<br />
    Persist database state on the file system, useful for simple monolithic APIs or temporary offloading.

  - [`hive/s3-storage`](/packages/@hive/s3-storage)<br />
    [readme](/packages/@hive/s3-storage/readme.md) ⋅ [examples](/packages/@hive/s3-storage/readme.md#examples)<br />
    Persist database state in S3, useful for when approaching scale.

  - [`hive/remote-storage`](/packages/@hive/remote-storage)<br />
    [readme](/packages/@hive/remote-storage/readme.md) ⋅ [examples](/packages/@hive/remote-storage/readme.md#examples)<br />
    Persist database state on a remote Hive instance, useful for replication.

- Drivers<br />

  - [`hive/bun-driver`](/packages/@hive/bun-driver)<br />
    [readme](/packages/@hive/bun-driver/readme.md) ⋅ [examples](/packages/@hive/bun-driver/readme.md#examples)<br />
    Enables runtime support for the Bun runtime.

- Networking<br />

  - [`hive/server`](/packages/@hive/server)<br />
    [readme](/packages/@hive/server/readme.md) ⋅ [examples](/packages/@hive/server/readme.md#examples)<br />
    Expose a Hive instance over the network.

  - [`hive/api`](/packages/@hive/api)<br />
    [readme](/packages/@hive/api/readme.md) ⋅ [examples](/packages/@hive/api/readme.md#examples)<br />
    Restful API wrapping Hive functionality via HTTP.

  - [`hive/api-key-auth`](/packages/@hive/api-key-auth)<br />
    [readme](/packages/@hive/api-key-auth/readme.md) ⋅ [examples](/packages/@hive/api-key-auth/readme.md#examples)<br />
    Secure an exposed Hive instance with granular API keys.

  - [`hive/static-auth`](/packages/@hive/static-auth)<br />
    [readme](/packages/@hive/static-auth/readme.md) ⋅ [examples](/packages/@hive/static-auth/readme.md#examples)<br />
    Secure an exposed Hive instance with static shared secrets.

  - [`hive/sockets`](/packages/@hive/sockets)<br />
    [readme](/packages/@hive/sockets/readme.md) ⋅ [examples](/packages/@hive/sockets/readme.md#examples)<br />
    Custom `WebSocketServer` and `WebSocketClient` implementation adding channel-based full-duplex communication between instances.

- Logging<br />

  - [`hive/console-logger`](/packages/@hive/console-logger)<br />
    [readme](/packages/@hive/console-logger/readme.md) ⋅ [examples](/packages/@hive/console-logger/readme.md#examples)<br />
    Print logs through the `console` interface.

  - [`hive/loki-logger`](/packages/@hive/loki-logger)<br />
    [readme](/packages/@hive/loki-logger/readme.md) ⋅ [examples](/packages/@hive/loki-logger/readme.md#examples)<br />
    Forward logs to a Loki instance.

  - [`hive/split-logger`](/packages/@hive/split-logger)<br />
    [readme](/packages/@hive/split-logger/readme.md) ⋅ [examples](/packages/@hive/split-logger/readme.md#examples)<br />
    Forward logs to multiple destinations.

- Customization and Development<br />

  - [`hive/sdk`](/packages/@hive/sdk)<br />
    [readme](/packages/@hive/sdk/readme.md) ⋅ [examples](/packages/@hive/sdk/readme.md#examples)<br />
    Shared interfaces and utilities used to develop custom components.

  - [`hive/streams`](/packages/@hive/streams)<br />
    [readme](/packages/@hive/streams/readme.md) ⋅ [examples](/packages/@hive/streams/readme.md#examples)<br />
    Utilities for working with streams of data.
