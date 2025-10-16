import { sqliteTable, text } from 'hive/drizzle';

export const Users = sqliteTable('users', {
  id: text().primaryKey(),
  name: text().notNull(),
  handle: text().notNull().unique(),
});
