# hive

## 2.1.13

### Patch Changes

- 858eded: Bumped internal sockets package

## 2.1.12

### Patch Changes

- d510282: Improved internal `ApiKeyStorage` handling

## 2.1.11

### Patch Changes

- 451f9c7: Strictened WebSocket types
- 451f9c7: Added new `ReplicationStorage`

## 2.1.10

### Patch Changes

- b3e7f25: Strictened WebSocket types

## 2.1.9

### Patch Changes

- 30f0b84: Added WebSocket Transport Layer

## 2.1.8

### Patch Changes

- ad61aed: Only create temporary directory if necessary

## 2.1.7

### Patch Changes

- 65bbb7d: Replaced `exists` imports from `node:fs/promises` with a minimal util

## 2.1.6

### Patch Changes

- f082875: Added `NodeDriver`

## 2.1.5

### Patch Changes

- 2fd538e: Updated transaction return types, reinforced tests
- 3386def: Updated connection handling

## 2.1.4

### Patch Changes

- dbb338a: Hardened WebSocket connections
- 82454a9: Renamed verification endpoint, added optional scope check
- dbb338a: Moved access probe to dedicated endpoint

## 2.1.3

### Patch Changes

- f0b0959: Fixed token probe race condition, simplified middleware

## 2.1.2

### Patch Changes

- d12bc32: Added custom `fetch` option to `RemoteStorage`

## 2.1.1

### Patch Changes

- 71ee458: Added `staticKeys` Option to `ApiKeyAuth`

## 2.1.0

### Minor Changes

- 6d0380b: Simplified configuration

### Patch Changes

- af3410d: Properly clean up temporary files
- 0097408: Adjusted UI to comply with latest API endpoint changes

## 2.0.6

### Patch Changes

- 0ff031e: Resolved write contention issue on high throughput

## 2.0.5

### Patch Changes

- e603d97: Re-implemented proper WAL handling

## 2.0.4

### Patch Changes

- 04cb570: Adjusted S3StorageIndex schema diffing

## 2.0.3

### Patch Changes

- 2ed8ad5: Ensure S3StorageIndex is provisioned with the correct schema

## 2.0.2

### Patch Changes

- 8258296: Added `handover` flag to S3 Storage

## 2.0.1

### Patch Changes

- be9339a: Improved Logging and Tracing

## 2.0.0

### Major Changes

- ea915ef: Added missing headers

## 1.2.4

### Patch Changes

- ce6c4dd: Improved build pipeline, minor cleanup

## 1.2.3

### Patch Changes

- 0979e0d: Improved Auth Logic

## 1.2.2

### Patch Changes

- 63d251f: Prevent Resource Resurrection
- ec83f06: Properly Free Stale Resoources

## 1.2.1

### Patch Changes

- 50c8d60: Improved Replication Strategy

## 1.2.0

### Minor Changes

- 8509ce9: Solidified Storage APIs

## 1.1.1

### Patch Changes

- db2652c: Added `hive.query` Shim
- d69dcfe: Fixed 'migrate' Export

## 1.1.0

### Minor Changes

- d9eefc8: Streamlined Transactions and Statements

## 1.0.12

### Patch Changes

- 91088e3: Simplified logging experience

## 1.0.11

### Patch Changes

- b7e20e4: Updated dependencies

## 1.0.9

### Patch Changes

- 95e2b51: Added basic UI

## 1.0.8

### Patch Changes

- 002d295: Added `Binary-Size` Fallback Header

## 1.0.7

### Patch Changes

- 2d70933: Added missing `Content-Length` header

## 1.0.6

### Patch Changes

- 71e68a1: Bumped `hive` to `1.0.5`

## 1.0.2

### Patch Changes

- 798d9fd: Updated readme

## 1.0.1

### Patch Changes

- af92e01: Updated readme.md

## 0.0.1

### Patch Changes

- 022f2af: Initial public release
- Updated dependencies [022f2af]
  - @hive/sdk@0.0.1
