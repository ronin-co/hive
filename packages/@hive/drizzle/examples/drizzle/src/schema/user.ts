import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const Users = sqliteTable('users', {
  id: text().primaryKey(),
  name: text().notNull(),
  handle: text().notNull().unique(),
});
