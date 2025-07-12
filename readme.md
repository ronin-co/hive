# Hive

---

[![Validate](https://github.com/ronin-co/hive/actions/workflows/validate.yml/badge.svg)](https://github.com/ronin-co/hive/actions/workflows/validate.yml)


## Repository

### Packages

#### Core

- [`hive`](/packages/hive/readme.md)
- [`@hive/sdk`](/packages/@hive/sdk/readme.md)

#### Drivers

- [`@hive/bun-driver`](/packages/@hive/bun-driver/readme.md)

#### Storage

- [`@hive/memory-storage`](/packages/@hive/memory-storage/readme.md)
- [`@hive/disk-storage`](/packages/@hive/disk-storage/readme.md)
- [`@hive/s3-storage`](/packages/@hive/s3-storage/readme.md)
- [`@hive/remote-storage`](/packages/@hive/remote-storage/readme.md)

#### Server

- [`@hive/server`](/packages/@hive/server/readme.md)
- [`@hive/api`](/packages/@hive/api/readme.md)
- [`@hive/auth`](/packages/@hive/auth/readme.md)
- [`@hive/sockets`](/packages/@hive/sockets/readme.md)

#### Logging

- [`@hive/console-logger`](/packages/console-logger/readme.md)
- [`@hive/loki-logger`](/packages/loki-logger/readme.md)
- [`@hive/split-logger`](/packages/split-logger/readme.md)

#### Features

- [`@hive/snapshots`](/packages/snapshots/readme.md)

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