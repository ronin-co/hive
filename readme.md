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

**Hive** (`hive`) allows for seamlessly embedding SQLite-backed Databases into modern TypeScript projects.

Its modular architecture and components allow it to scale from small in-memory demos or test-scenarios to full-blown replicated and S3-based production setups.

### Features:

- **Pure TypeScript and Web Standards**<br />
  Ships with components to support any runtime ranging from Browsers and Workers to full-fledged runtimes like Bun, Deno or Node.

- **Various Storage Implementations**<br />
  Storage implementations including `MemoryStorage`, `DiskStorage`, `S3Storage` and `RemoteStorage` enable seamless instantiation of Hive instances for testing, synchronized desktop and mobile clients, or globally replicated APIs.

- **Built-in Replication & Sync**<br />
  Keep clients and server-replicas in sync with automatic, bidirectional replication.

- **Extensible SDK**<br />
  Well-documented API for building custom components, tailored to your specific needs.

- **Lightweight & Performant**<br />
  Optimized for treeshaking to ship the most minimal bundle size and performance to allow for interacting with Databases as soon as possible.


Contents
---

- [Installation](#installation)<br />
  Learn how to add `hive` to your project.

- [Usage](#usage)<br />
  Create, query and manage your first Databases.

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