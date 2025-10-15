import { Database, Hive } from 'hive';
import { MemoryStorage } from 'hive/memory-storage';
import { NodeDriver } from 'hive/node-driver';

const hive = await new Hive({
  logger: console,
  driver: new NodeDriver(),
  storage: new MemoryStorage(),
}).start();

const { resource: db } = await hive.create(new Database({ id: 'main' }));

await db.query([
  'CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT);',
  {
    sql: 'INSERT INTO users (id, name) VALUES (?, ?);',
    params: [crypto.randomUUID(), 'John Doe'],
  },
]);

const [{ rows: users }] = await db.query<[{ id: string; name: string }]>([
  'SELECT * FROM users;',
]);

console.log(users);
