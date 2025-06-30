# sqlite-engine

[![Validate](https://github.com/ronin-co/engine/actions/workflows/validate.yml/badge.svg)](https://github.com/ronin-co/engine/actions/workflows/validate.yml)

## Repository

### Packages

#### Core

- [`sqlite-engine`](/packages/sqlite-engine/readme.md)
- [`@sqlite-engine/sdk`](/packages/@sqlite-engine/sdk/readme.md)

#### Drivers

- [`@sqlite-engine/bun-driver`](/packages/@sqlite-engine/bun-driver/readme.md)

#### Storage

- [`@sqlite-engine/memory-storage`](/packages/@sqlite-engine/memory-storage/readme.md)
- [`@sqlite-engine/disk-storage`](/packages/@sqlite-engine/disk-storage/readme.md)
- [`@sqlite-engine/s3-storage`](/packages/@sqlite-engine/s3-storage/readme.md)
- [`@sqlite-engine/remote-storage`](/packages/@sqlite-engine/remote-storage/readme.md)

#### Server

- [`@sqlite-engine/server`](/packages/@sqlite-engine/server/readme.md)
- [`@sqlite-engine/api`](/packages/@sqlite-engine/api/readme.md)
- [`@sqlite-engine/auth`](/packages/@sqlite-engine/auth/readme.md)
- [`@sqlite-engine/sockets`](/packages/@sqlite-engine/sockets/readme.md)

#### Logging

- [`@sqlite-engine/console-logger`](/packages/@sqlite-engine/console-logger/readme.md)
- [`@sqlite-engine/loki-logger`](/packages/@sqlite-engine/loki-logger/readme.md)
- [`@sqlite-engine/split-logger`](/packages/@sqlite-engine/split-logger/readme.md)

#### Features

- [`@sqlite-engine/snapshots`](/packages/@sqlite-engine/snapshots/readme.md)

### Examples

- [`logging`](/examples/logging/readme.md)
- [`replication`](/examples/replication/readme.md)
- [`s3-storage`](/examples/s3-storage/readme.md)
- [`snapshots`](/examples/snapshots/readme.md)

## Lifecycle

### Develop

```bash
bun run dev
```

### Build

```bash
bun run build
```

### Types

```bash
bun run typecheck
```

### Test

```bash
bun run test
```

### Release

```bash
bun run release
```