import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, index, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table (updated for Replit Auth + Stripe)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  // Stripe fields
  stripeCustomerId: varchar("stripe_customer_id"),
  stripeSubscriptionId: varchar("stripe_subscription_id"),
  subscriptionStatus: varchar("subscription_status"), // "trial", "active", "past_due", "canceled", "incomplete"
  subscriptionTier: varchar("subscription_tier").default("pro"), // "basic", "pro", "unlimited"
  cancelAtPeriodEnd: varchar("cancel_at_period_end").default("false"), // "true" if subscription will cancel at end of period
  trialEndsAt: timestamp("trial_ends_at"),
  subscriptionEndsAt: timestamp("subscription_ends_at"),
  // Usage tracking for tiered limits
  monthlyUsageCount: varchar("monthly_usage_count").default("0"),
  usageResetDate: timestamp("usage_reset_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export const tattooGenerations = pgTable("tattoo_generations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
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
  userId: true,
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
