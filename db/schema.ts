import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";
export const users = sqliteTable("users", {
  id: text("id").primaryKey(), username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(), passwordHash: text("password_hash").notNull(), createdAt: integer("created_at").notNull(),
});
export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  csrf: text("csrf").notNull(), expiresAt: integer("expires_at").notNull(),
});
export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(), createdAt: integer("created_at").notNull(),
}, t => [index("posts_created_idx").on(t.createdAt)]);
export const limits = sqliteTable("rate_limits", { key: text("key").primaryKey(), hits: integer("hits").notNull(), expiresAt: integer("expires_at").notNull() });
