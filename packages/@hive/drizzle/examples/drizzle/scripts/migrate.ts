import { migrate } from 'hive/drizzle';
import { db, hive } from '@/db';

await migrate(hive, db, {
  migrationsFolder: './drizzle',
});
