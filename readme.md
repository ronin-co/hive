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

**Hive** (`hive`) is a TypeScript-first, Web-Standard-oriented SQLite toolkit for modern web and server stacks (browsers, Workers, Bun, Deno, Node, and beyond).

It allows for seamlessly embedding SQLite into existing TypeScript projects, with a modular architecture that scales from light-weight in-memory demos to full-blown replicated and S3-backed production databases.

### Features:

- **Pure TypeScript and Web Standards**<br />
  Ships with components to support any runtime ranging from the Browser and Workers to full-fledged runtimes like Bun, Deno or Node.

- **Various Storage Implementations**<br />
  Storage implementations including `MemoryStorage`, `DiskStorage`, `S3Storage` and `RemoteStorage` allow for implementing `Hive` instances easily in tests, dekstop clients, APIs and synchronized mobile clients.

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