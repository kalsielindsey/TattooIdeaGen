import { 
  type User, 
  type UpsertUser, 
  type TattooGeneration, 
  type InsertTattooGeneration,
  users,
  tattooGenerations,
} from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  // Subscription operations
  updateUserSubscription(
    userId: string,
    data: {
      stripeCustomerId?: string;
      stripeSubscriptionId?: string;
      subscriptionStatus?: string;
      trialEndsAt?: Date | null;
      subscriptionEndsAt?: Date | null;
    }
  ): Promise<User>;
  // Tattoo generation operations
  createTattooGeneration(generation: InsertTattooGeneration): Promise<TattooGeneration>;
  getTattooGeneration(id: string): Promise<TattooGeneration | undefined>;
  getAllTattooGenerations(): Promise<TattooGeneration[]>;
  completeTattooGeneration(
    id: string, 
    selectedOption: string, 
    printImageUrl: string, 
    stencilImageUrl: string
  ): Promise<TattooGeneration>;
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
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserSubscription(
    userId: string,
    data: {
      stripeCustomerId?: string;
      stripeSubscriptionId?: string;
      subscriptionStatus?: string;
      trialEndsAt?: Date | null;
      subscriptionEndsAt?: Date | null;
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
  async createTattooGeneration(insertGeneration: InsertTattooGeneration): Promise<TattooGeneration> {
    const [generation] = await db
      .insert(tattooGenerations)
      .values({
        ...insertGeneration,
        status: "initial",
      })
      .returning();
    return generation;
  }

  async getTattooGeneration(id: string): Promise<TattooGeneration | undefined> {
    const [generation] = await db
      .select()
      .from(tattooGenerations)
      .where(eq(tattooGenerations.id, id));
    return generation;
  }

  async getAllTattooGenerations(): Promise<TattooGeneration[]> {
    return await db
      .select()
      .from(tattooGenerations)
      .orderBy(tattooGenerations.createdAt);
  }

  async completeTattooGeneration(
    id: string,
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
      .where(eq(tattooGenerations.id, id))
      .returning();

    if (!generation) {
      throw new Error("Generation not found");
    }

    return generation;
  }
}

export const storage = new DatabaseStorage();
