import { type User, type InsertUser, type TattooGeneration, type InsertTattooGeneration } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createTattooGeneration(generation: InsertTattooGeneration): Promise<TattooGeneration>;
  getTattooGeneration(id: string): Promise<TattooGeneration | undefined>;
  getAllTattooGenerations(): Promise<TattooGeneration[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private tattooGenerations: Map<string, TattooGeneration>;

  constructor() {
    this.users = new Map();
    this.tattooGenerations = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async createTattooGeneration(insertGeneration: InsertTattooGeneration): Promise<TattooGeneration> {
    const id = randomUUID();
    const generation: TattooGeneration = {
      ...insertGeneration,
      enhancedPrompt: insertGeneration.enhancedPrompt ?? null,
      id,
      createdAt: new Date(),
    };
    this.tattooGenerations.set(id, generation);
    return generation;
  }

  async getTattooGeneration(id: string): Promise<TattooGeneration | undefined> {
    return this.tattooGenerations.get(id);
  }

  async getAllTattooGenerations(): Promise<TattooGeneration[]> {
    return Array.from(this.tattooGenerations.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }
}

export const storage = new MemStorage();
