import { drizzle } from 'hive/drizzle';
import { db, hive } from '@/db';
import { Users } from '@/schema/user';

// Create a new Drizzle instance.
const client = drizzle(hive, db);

// Insert a new user.
await client.insert(Users).values({
  id: crypto.randomUUID(),
  name: crypto.randomUUID(),
  handle: crypto.randomUUID(),
});

// Get all users.
console.info(await client.select().from(Users));

// Shut down gracefully.
process.on('SIGINT', () => hive.stop().then(() => process.exit(0)));
