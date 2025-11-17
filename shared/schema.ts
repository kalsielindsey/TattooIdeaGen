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
  // Step 1: Three on-skin variations to choose from
  onSkinOption1: text("on_skin_option_1").notNull(),
  onSkinOption2: text("on_skin_option_2").notNull(),
  onSkinOption3: text("on_skin_option_3").notNull(),
  // Step 2: User selects one, then we generate these
  selectedOption: text("selected_option"), // "1", "2", or "3"
  printImageUrl: text("print_image_url"),
  stencilImageUrl: text("stencil_image_url"),
  status: text("status").notNull().default("initial"), // "initial" or "complete"
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertTattooGenerationSchema = createInsertSchema(tattooGenerations).omit({
  id: true,
  createdAt: true,
  status: true,
});

export type InsertTattooGeneration = z.infer<typeof insertTattooGenerationSchema>;
export type TattooGeneration = typeof tattooGenerations.$inferSelect;

export const generateTattooRequestSchema = z.object({
  prompt: z.string().min(10, "Please provide a detailed description (at least 10 characters)"),
  referenceImages: z.array(z.string()).optional(),
});

export type GenerateTattooRequest = z.infer<typeof generateTattooRequestSchema>;
