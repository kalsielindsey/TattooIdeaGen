import { 
  type User, 
  type UpsertUser, 
  type TattooGeneration, 
  type InsertTattooGeneration,
  users,
  tattooGenerations,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, sql, desc } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserProfile(userId: string, data: { firstName: string; lastName: string }): Promise<User>;
  // Subscription operations
  updateUserSubscription(
    userId: string,
    data: {
      stripeCustomerId?: string;
      stripeSubscriptionId?: string;
      subscriptionStatus?: string;
      subscriptionTier?: string;
      cancelAtPeriodEnd?: string;
      trialEndsAt?: Date | null;
      subscriptionEndsAt?: Date | null;
      monthlyUsageCount?: string;
      usageResetDate?: Date | null;
    }
  ): Promise<User>;
  // Tattoo generation operations
  createTattooGeneration(userId: string, generation: InsertTattooGeneration): Promise<TattooGeneration>;
  getTattooGeneration(id: string, userId: string): Promise<TattooGeneration | undefined>;
  getUserTattooGenerations(userId: string): Promise<TattooGeneration[]>;
  completeTattooGeneration(
    id: string,
    userId: string,
    selectedOption: string, 
    printImageUrl: string, 
    stencilImageUrl: string
  ): Promise<TattooGeneration>;
  // Admin operations
  deleteUser(userId: string): Promise<void>;
  // Analytics operations (admin only)
  getAllUsers(): Promise<User[]>;
  getUserCount(): Promise<number>;
  getUsersByTier(): Promise<{ tier: string; count: number }[]>;
  getUsersByStatus(): Promise<{ status: string; count: number }[]>;
  getSignupsByDate(days: number): Promise<{ date: string; count: number }[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations (required for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          subscriptionStatus: userData.subscriptionStatus,
          subscriptionTier: userData.subscriptionTier,
          trialEndsAt: userData.trialEndsAt,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserProfile(userId: string, data: { firstName: string; lastName: string }): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        firstName: data.firstName,
        lastName: data.lastName,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    
    if (!user) {
      throw new Error("User not found");
    }
    
    return user;
  }

  async updateUserSubscription(
    userId: string,
    data: {
      stripeCustomerId?: string;
      stripeSubscriptionId?: string;
      subscriptionStatus?: string;
      subscriptionTier?: string;
      cancelAtPeriodEnd?: string;
      trialEndsAt?: Date | null;
      subscriptionEndsAt?: Date | null;
      monthlyUsageCount?: string;
      usageResetDate?: Date | null;
    }
  ): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    
    if (!user) {
      throw new Error("User not found");
    }
    
    return user;
  }

  // Tattoo generation operations
  async createTattooGeneration(userId: string, insertGeneration: InsertTattooGeneration): Promise<TattooGeneration> {
    const [generation] = await db
      .insert(tattooGenerations)
      .values({
        ...insertGeneration,
        userId,
        status: "initial",
      })
      .returning();
    return generation;
  }

  async getTattooGeneration(id: string, userId: string): Promise<TattooGeneration | undefined> {
    const [generation] = await db
      .select()
      .from(tattooGenerations)
      .where(and(eq(tattooGenerations.id, id), eq(tattooGenerations.userId, userId)));
    return generation;
  }

  async getUserTattooGenerations(userId: string): Promise<TattooGeneration[]> {
    return await db
      .select()
      .from(tattooGenerations)
      .where(eq(tattooGenerations.userId, userId))
      .orderBy(tattooGenerations.createdAt);
  }

  async completeTattooGeneration(
    id: string,
    userId: string,
    selectedOption: string,
    printImageUrl: string,
    stencilImageUrl: string
  ): Promise<TattooGeneration> {
    const [generation] = await db
      .update(tattooGenerations)
      .set({
        selectedOption,
        printImageUrl,
        stencilImageUrl,
        status: "complete",
      })
      .where(and(eq(tattooGenerations.id, id), eq(tattooGenerations.userId, userId)))
      .returning();

    if (!generation) {
      throw new Error("Generation not found or access denied");
    }

    return generation;
  }

  // Admin operations
  async deleteUser(userId: string): Promise<void> {
    // Delete user and all related data in a transaction
    await db.transaction(async (tx) => {
      // First, delete all tattoo generations for this user
      await tx
        .delete(tattooGenerations)
        .where(eq(tattooGenerations.userId, userId));
      
      // Then delete the user
      await tx
        .delete(users)
        .where(eq(users.id, userId));
    });
  }

  // Analytics operations (admin only)
  async getAllUsers(): Promise<User[]> {
    return await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt));
  }

  async getUserCount(): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(users);
    return Number(result[0]?.count || 0);
  }

  async getUsersByTier(): Promise<{ tier: string; count: number }[]> {
    const result = await db
      .select({
        tier: users.subscriptionTier,
        count: sql<number>`count(*)`,
      })
      .from(users)
      .groupBy(users.subscriptionTier);
    
    return result.map(r => ({
      tier: r.tier || 'trial',
      count: Number(r.count),
    }));
  }

  async getUsersByStatus(): Promise<{ status: string; count: number }[]> {
    const result = await db
      .select({
        status: users.subscriptionStatus,
        count: sql<number>`count(*)`,
      })
      .from(users)
      .groupBy(users.subscriptionStatus);
    
    return result.map(r => ({
      status: r.status || 'trial',
      count: Number(r.count),
    }));
  }

  async getSignupsByDate(days: number): Promise<{ date: string; count: number }[]> {
    const result = await db
      .select({
        date: sql<string>`DATE(${users.createdAt})`,
        count: sql<number>`count(*)`,
      })
      .from(users)
      .where(sql`${users.createdAt} >= NOW() - make_interval(days => ${days})`)
      .groupBy(sql`DATE(${users.createdAt})`)
      .orderBy(sql`DATE(${users.createdAt})`);
    
    return result.map(r => ({
      date: r.date,
      count: Number(r.count),
    }));
  }
}

export const storage = new DatabaseStorage();
