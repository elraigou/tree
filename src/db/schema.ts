import { pgTable, uuid, jsonb } from "drizzle-orm/pg-core";
import type { Task } from "../app/engine";
export const prototypes = pgTable("tree_prototypes", {
  id: uuid("id").primaryKey(),
  data: jsonb("data").$type<{ tasks: Task[]; colors: string[] }>().notNull(),
});
