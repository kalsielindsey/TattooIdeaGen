import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const tattooGenerations = pgTable("tattoo_generations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  prompt: text("prompt").notNull(),
  enhancedPrompt: text("enhanced_prompt"),
  onSkinImageUrl: text("on_skin_image_url").notNull(),
  printImageUrl: text("print_image_url").notNull(),
  stencilImageUrl: text("stencil_image_url").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertTattooGenerationSchema = createInsertSchema(tattooGenerations).omit({
  id: true,
  createdAt: true,
});

export type InsertTattooGeneration = z.infer<typeof insertTattooGenerationSchema>;
export type TattooGeneration = typeof tattooGenerations.$inferSelect;

export const generateTattooRequestSchema = z.object({
  prompt: z.string().min(10, "Please provide a detailed description (at least 10 characters)"),
  referenceImages: z.array(z.string()).optional(),
});

export type GenerateTattooRequest = z.infer<typeof generateTattooRequestSchema>;
