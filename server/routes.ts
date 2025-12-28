import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { users } from "@shared/schema";
import { analyzeReferenceImages, generateTattooImage, generateFlatVersion, enhancePrompt } from "./gemini";
import { setupAuth, isAuthenticated, hasActiveSubscription, hasRemainingUsage, isAdmin } from "./replitAuth";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { customersApi, subscriptionsApi, cardsApi } from "./square";
import crypto from "crypto";

if (!process.env.SQUARE_ACCESS_TOKEN) {
  throw new Error('Missing required Square secret: SQUARE_ACCESS_TOKEN');
}

const SQUARE_LOCATION_ID = process.env.SQUARE_LOCATION_ID || '';
const SQUARE_PLAN_VARIATION_ID = process.env.SQUARE_PLAN_VARIATION_ID || '';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  await setupAuth(app);

  // Square configuration endpoint for frontend
  app.get('/api/square-config', (req, res) => {
    res.json({
      applicationId: process.env.SQUARE_APPLICATION_ID || '',
      locationId: process.env.SQUARE_LOCATION_ID || '',
    });
  });

  // Auth endpoint - get current user
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Update user profile
  app.patch('/api/user/profile', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { firstName, lastName } = req.body;

      if (!firstName || !lastName) {
        return res.status(400).json({ message: "First name and last name are required" });
      }

      const updatedUser = await storage.updateUserProfile(userId, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });

      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Step 1: Generate initial 3 on-skin variations (requires active subscription/trial)
  app.post("/api/generate-initial", isAuthenticated, hasActiveSubscription, hasRemainingUsage, upload.array("referenceImages", 10), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { prompt } = req.body;

      if (!prompt || typeof prompt !== "string" || prompt.trim().length < 10) {
        return res.status(400).json({ 
          message: "Please provide a detailed description (at least 10 characters)" 
        });
      }

      const files = req.files as Express.Multer.File[] | undefined;
      const base64Images: string[] = [];

      if (files && files.length > 0) {
        for (const file of files) {
          const base64 = file.buffer.toString("base64");
          base64Images.push(base64);
        }
      }

      let enhancedPrompt = prompt;

      if (base64Images.length > 0) {
        console.log(`Analyzing ${base64Images.length} reference images with Gemini...`);
        enhancedPrompt = await analyzeReferenceImages(prompt, base64Images);
        console.log("Enhanced prompt created from reference analysis");
      }

      console.log("Generating three distinct on-skin variations with Gemini AI...");
      
      // Generate 3 variations with different style directions for noticeable variety
      const [onSkinOption1, onSkinOption2, onSkinOption3] = await Promise.all([
        generateTattooImage(enhancedPrompt, "on-skin", 0), // Bold traditional style
        generateTattooImage(enhancedPrompt, "on-skin", 1), // Delicate fine-line style  
        generateTattooImage(enhancedPrompt, "on-skin", 2), // Modern illustrative style
      ]);

      console.log("All three on-skin variations generated successfully");

      const tattooGeneration = await storage.createTattooGeneration(userId, {
        prompt,
        enhancedPrompt,
        onSkinOption1,
        onSkinOption2,
        onSkinOption3,
      });

      res.json(tattooGeneration);
    } catch (error) {
      console.error("Error generating initial variations:", error);
      
      if (error instanceof Error) {
        if (error.message.includes("API key")) {
          return res.status(500).json({ 
            message: "AI configuration issue. Please check your setup." 
          });
        }
        if (error.message.includes("quota") || error.message.includes("rate limit")) {
          return res.status(429).json({ 
            message: "Rate limit exceeded. Please try again in a few moments." 
          });
        }
        if (error.message.includes("variation")) {
          return res.status(500).json({ 
            message: `Image generation failed: ${error.message}` 
          });
        }
        return res.status(500).json({ message: error.message });
      }
      
      res.status(500).json({ message: "Failed to generate tattoo designs. Please try again." });
    }
  });

  // Step 2: Complete generation with print and stencil after user selection (requires active subscription/trial, idempotency enforced)
  app.post("/api/complete-generation/:id", isAuthenticated, hasActiveSubscription, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      const { selectedOption } = req.body;

      if (!selectedOption || !["1", "2", "3"].includes(selectedOption)) {
        return res.status(400).json({ 
          message: "Please select a valid option (1, 2, or 3)" 
        });
      }

      const generation = await storage.getTattooGeneration(id, userId);
      if (!generation) {
        return res.status(404).json({ message: "Generation not found or access denied" });
      }

      // Idempotency check: prevent re-completion of already completed generations
      if (generation.printImageUrl || generation.stencilImageUrl || generation.status === 'complete') {
        return res.status(400).json({ 
          message: "This design has already been completed. Each design can only be finalized once." 
        });
      }

      console.log(`User selected option ${selectedOption}. Generating complete flat versions (print and stencil)...`);

      // Get the selected on-skin image as reference
      let selectedImageUrl: string;
      switch (selectedOption) {
        case "1":
          selectedImageUrl = generation.onSkinOption1;
          break;
        case "2":
          selectedImageUrl = generation.onSkinOption2;
          break;
        case "3":
          selectedImageUrl = generation.onSkinOption3;
          break;
        default:
          return res.status(400).json({ message: "Invalid option selected" });
      }

      // Validate the selected image exists
      if (!selectedImageUrl || !selectedImageUrl.startsWith("data:")) {
        console.error("Invalid image data for selected option:", selectedOption);
        return res.status(500).json({ 
          message: "Selected image data is invalid. Please try generating again." 
        });
      }

      // Use the original prompt for context when creating flat versions
      const originalPrompt = generation.enhancedPrompt || generation.prompt;

      // Generate complete flat versions (not curved on skin)
      const [printImageUrl, stencilImageUrl] = await Promise.all([
        generateFlatVersion(selectedImageUrl, originalPrompt, "print"),
        generateFlatVersion(selectedImageUrl, originalPrompt, "stencil"),
      ]);

      console.log("Complete flat versions (print and stencil) generated successfully");

      const completed = await storage.completeTattooGeneration(
        id,
        userId,
        selectedOption,
        printImageUrl,
        stencilImageUrl
      );

      res.json(completed);
    } catch (error) {
      console.error("Error completing generation:", error);
      
      if (error instanceof Error) {
        if (error.message.includes("not found")) {
          return res.status(404).json({ message: error.message });
        }
        if (error.message.includes("quota") || error.message.includes("rate limit")) {
          return res.status(429).json({ 
            message: "Rate limit exceeded. Please try again in a few moments." 
          });
        }
        return res.status(500).json({ message: error.message });
      }
      
      res.status(500).json({ message: "Failed to complete generation. Please try again." });
    }
  });

  app.get("/api/generations", isAuthenticated, hasActiveSubscription, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const generations = await storage.getUserTattooGenerations(userId);
      res.json(generations);
    } catch (error) {
      console.error("Error fetching generations:", error);
      res.status(500).json({ message: "Failed to fetch generations" });
    }
  });

  app.get("/api/generations/:id", isAuthenticated, hasActiveSubscription, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const generation = await storage.getTattooGeneration(req.params.id, userId);
      if (!generation) {
        return res.status(404).json({ message: "Generation not found or access denied" });
      }
      res.json(generation);
    } catch (error) {
      console.error("Error fetching generation:", error);
      res.status(500).json({ message: "Failed to fetch generation" });
    }
  });

  // Enhance user's prompt with AI suggestions (requires active subscription/trial)
  app.post("/api/enhance-prompt", isAuthenticated, hasActiveSubscription, async (req, res) => {
    try {
      const { prompt } = req.body;

      if (!prompt || typeof prompt !== "string" || prompt.trim().length < 3) {
        return res.status(400).json({ 
          message: "Please provide a concept to enhance (at least 3 characters)" 
        });
      }

      console.log("Enhancing user prompt...");
      const enhanced = await enhancePrompt(prompt.trim());
      
      res.json({ enhanced });
    } catch (error) {
      console.error("Error enhancing prompt:", error);
      
      if (error instanceof Error) {
        return res.status(500).json({ message: error.message });
      }
      
      res.status(500).json({ message: "Failed to enhance prompt. Please try again." });
    }
  });

  // Square subscription management - Premium plan ($4.99/month)
  app.post('/api/create-subscription', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { sourceId } = req.body; // Card nonce from Square payment form

      if (!sourceId) {
        return res.status(400).json({ message: "Payment method required" });
      }

      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      let customerId = user.squareCustomerId;

      // Create Square customer if they don't have one
      if (!customerId) {
        console.log("Creating Square customer for user:", userId);
        try {
          const { result } = await customersApi.createCustomer({
            emailAddress: user.email || undefined,
            givenName: user.firstName || undefined,
            familyName: user.lastName || undefined,
            referenceId: userId,
          });
          customerId = result.customer?.id || null;
        } catch (customerError: any) {
          console.error("Error creating Square customer:", JSON.stringify(customerError, null, 2));
          throw new Error(`Customer creation failed: ${customerError.message || 'Unknown error'}`);
        }
        
        if (!customerId) {
          throw new Error("Failed to create Square customer");
        }
        
        await storage.updateUserSubscription(userId, {
          squareCustomerId: customerId,
        });
      }

      // First, create a card on file using the payment nonce
      console.log("Creating card on file for customer:", customerId);
      let cardId: string;
      try {
        const cardResult = await cardsApi.createCard({
          idempotencyKey: crypto.randomUUID(),
          sourceId: sourceId, // The card nonce from the frontend
          card: {
            customerId,
          },
        });
        cardId = cardResult.result.card?.id || '';
        if (!cardId) {
          throw new Error("No card ID returned");
        }
      } catch (cardError: any) {
        console.error("Error creating card:", JSON.stringify(cardError, null, 2));
        throw new Error(`Card creation failed: ${cardError.message || 'Unknown error'}`);
      }

      // Create subscription with 3-day trial using the stored card
      console.log("Creating subscription with card:", cardId, "location:", SQUARE_LOCATION_ID, "plan:", SQUARE_PLAN_VARIATION_ID);
      let result;
      try {
        const subResponse = await subscriptionsApi.createSubscription({
          idempotencyKey: crypto.randomUUID(),
          locationId: SQUARE_LOCATION_ID,
          customerId,
          planVariationId: SQUARE_PLAN_VARIATION_ID,
          cardId: cardId,
          startDate: new Date().toISOString().split('T')[0],
        });
        result = subResponse.result;
      } catch (subError: any) {
        console.error("Error creating subscription:", JSON.stringify(subError, null, 2));
        throw new Error(`Subscription creation failed: ${subError.message || 'Unknown error'}`);
      }

      const subscription = result.subscription;

      if (!subscription) {
        throw new Error("Failed to create subscription");
      }

      // Activate trial immediately
      const trialEndsAt = new Date();
      trialEndsAt.setDate(trialEndsAt.getDate() + 3); // 3 days from now

      await storage.updateUserSubscription(userId, {
        squareSubscriptionId: subscription.id,
        subscriptionStatus: 'trial',
        subscriptionTier: 'premium',
        trialEndsAt,
        cancelAtPeriodEnd: 'false',
      });

      res.json({ 
        success: true, 
        subscriptionId: subscription.id,
        status: 'trial'
      });
    } catch (error: any) {
      console.error("Error creating subscription:", error);
      res.status(500).json({ message: error.message || "Failed to create subscription" });
    }
  });

  // Cancel subscription endpoint
  app.post('/api/cancel-subscription', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!user.squareSubscriptionId) {
        return res.status(400).json({ message: "No active subscription found" });
      }

      // Cancel the Square subscription
      const { result } = await subscriptionsApi.cancelSubscription(user.squareSubscriptionId);

      // Update user record to mark as canceled
      await storage.updateUserSubscription(userId, {
        subscriptionStatus: 'canceled',
        cancelAtPeriodEnd: 'true',
      });

      res.json({ 
        message: "Subscription has been canceled",
        cancelAtPeriodEnd: true,
      });
    } catch (error: any) {
      console.error("Error canceling subscription:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Square webhook handler
  app.post('/api/webhook/square', async (req, res) => {
    try {
      const event = req.body;
      
      console.log('Square webhook received:', event.type);

      // Handle subscription events
      switch (event.type) {
        case 'subscription.created':
        case 'subscription.updated': {
          const subscription = event.data?.object?.subscription;
          
          if (!subscription) {
            console.error('No subscription data in webhook');
            return res.status(400).json({ error: 'No subscription data' });
          }

          const customerId = subscription.customer_id;
          const [user] = await db.select().from(users).where(eq(users.squareCustomerId, customerId));
          
          if (user) {
            // Map Square status to app status
            const status = subscription.status === 'ACTIVE' ? 'active' 
                         : subscription.status === 'CANCELED' ? 'canceled'
                         : subscription.status === 'PAUSED' ? 'past_due'
                         : 'trial';

            await storage.updateUserSubscription(user.id, {
              squareSubscriptionId: subscription.id,
              subscriptionStatus: status,
              subscriptionTier: 'premium',
              cancelAtPeriodEnd: 'false',
            });
            
            console.log(`✓ Subscription ${event.type} for user ${user.id} - Status: ${status}`);
          }
          break;
        }

        case 'subscription.canceled': {
          const subscription = event.data?.object?.subscription;
          
          if (!subscription) {
            break;
          }

          const customerId = subscription.customer_id;
          const [user] = await db.select().from(users).where(eq(users.squareCustomerId, customerId));
          
          if (user) {
            await storage.updateUserSubscription(user.id, {
              subscriptionStatus: 'canceled',
            });
            console.log(`✓ Subscription canceled for user ${user.id}`);
          }
          break;
        }

        case 'payment.updated': {
          const payment = event.data?.object?.payment;
          
          if (payment && payment.status === 'FAILED') {
            // Handle failed payment - find subscription by payment details
            console.log('Payment failed:', payment.id);
            // Square will automatically retry failed payments
          }
          break;
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error('Error handling Square webhook:', error);
      res.status(500).json({ error: 'Webhook handler failed' });
    }
  });

  // Admin-only Analytics Endpoints
  app.get('/api/admin/analytics/overview', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const [totalUsers, tierData, statusData, signupsData] = await Promise.all([
        storage.getUserCount(),
        storage.getUsersByTier(),
        storage.getUsersByStatus(),
        storage.getSignupsByDate(30), // Last 30 days
      ]);

      res.json({
        totalUsers,
        tierBreakdown: tierData,
        statusBreakdown: statusData,
        signupsByDate: signupsData,
      });
    } catch (error) {
      console.error('Error fetching analytics overview:', error);
      res.status(500).json({ message: 'Failed to fetch analytics' });
    }
  });

  app.get('/api/admin/analytics/users', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error('Error fetching user list:', error);
      res.status(500).json({ message: 'Failed to fetch user list' });
    }
  });

  app.delete('/api/admin/users/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const userIdToDelete = req.params.id;

      // Prevent admin from deleting themselves
      const adminUserId = (req as any).user.claims.sub;
      if (userIdToDelete === adminUserId) {
        return res.status(400).json({ message: "You cannot delete your own account" });
      }

      // Get user to check for Square subscription
      const user = await storage.getUser(userIdToDelete);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Cancel Square subscription if active
      if (user.squareSubscriptionId) {
        try {
          await subscriptionsApi.cancelSubscription(user.squareSubscriptionId);
          console.log(`Canceled Square subscription ${user.squareSubscriptionId} for user ${userIdToDelete}`);
        } catch (squareError: any) {
          console.error('Error canceling Square subscription:', squareError);
          // Continue with deletion even if Square cancellation fails
          // The subscription might already be canceled or inactive
        }
      }

      // Delete user and all related data
      await storage.deleteUser(userIdToDelete);

      console.log(`Successfully deleted user ${userIdToDelete} (${user.email})`);
      res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ message: 'Failed to delete user' });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
