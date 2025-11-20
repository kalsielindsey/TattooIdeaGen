import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import Stripe from "stripe";
import { storage } from "./storage";
import { users } from "@shared/schema";
import { analyzeReferenceImages, generateTattooImage, generateFlatVersion, enhancePrompt } from "./gemini";
import { setupAuth, isAuthenticated, hasActiveSubscription, hasRemainingUsage, isAdmin } from "./replitAuth";
import { db } from "./db";
import { eq } from "drizzle-orm";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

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

      // Increment usage count after successful generation
      const user = await storage.getUser(userId);
      if (user) {
        const currentUsage = parseInt(user.monthlyUsageCount || '0', 10);
        await storage.updateUserSubscription(userId, {
          monthlyUsageCount: (currentUsage + 1).toString(),
        });
      }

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

  // Stripe subscription management - Single premium plan
  app.post('/api/create-checkout-session', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;

      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      let customerId = user.stripeCustomerId;

      // Create Stripe customer if they don't have one
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email || undefined,
          metadata: {
            userId: userId,
          },
        });
        customerId = customer.id;
        
        await storage.updateUserSubscription(userId, {
          stripeCustomerId: customerId,
        });
      }

      // Single premium subscription at $9.99/month
      // Create checkout session for subscription with 3-day trial (card required upfront)
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: 'subscription',
        payment_method_types: ['card'],
        payment_method_collection: 'always', // Require card upfront to prevent trial abuse
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'AI Tattoo Design Generator - Premium',
              description: 'Unlimited AI-powered tattoo designs with print-ready artwork',
            },
            recurring: {
              interval: 'month',
            },
            unit_amount: 999, // $9.99
          },
          quantity: 1,
        }],
        subscription_data: {
          trial_period_days: 3,
          metadata: {
            tier: 'premium',
          },
        },
        success_url: `${req.protocol}://${req.hostname}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${req.protocol}://${req.hostname}/pricing`,
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ message: error.message });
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

      if (!user.stripeSubscriptionId) {
        return res.status(400).json({ message: "No active subscription found" });
      }

      // Cancel the subscription at period end (user keeps access until end of billing period)
      const subscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });

      const periodEnd = (subscription as any).current_period_end;

      // Update user record - keep status as 'active' so they retain access until period end
      // Set cancelAtPeriodEnd flag so UI can show appropriate messaging
      await storage.updateUserSubscription(userId, {
        subscriptionStatus: 'active', // Keep active status so user retains access
        cancelAtPeriodEnd: 'true', // Mark subscription as scheduled for cancellation
        subscriptionEndsAt: periodEnd 
          ? new Date(periodEnd * 1000) 
          : undefined,
      });

      res.json({ 
        message: "Subscription will be canceled at the end of your billing period",
        endsAt: periodEnd 
          ? new Date(periodEnd * 1000) 
          : null,
        cancelAtPeriodEnd: true,
      });
    } catch (error: any) {
      console.error("Error canceling subscription:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Stripe webhook handler
  app.post('/api/webhook/stripe', async (req, res) => {
    const sig = req.headers['stripe-signature'];
    
    if (!sig) {
      return res.status(400).send('No signature provided');
    }

    let event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET || ''
      );
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Helper function to normalize Stripe status to app status
    const normalizeSubscriptionStatus = (stripeStatus: string): string => {
      // Map Stripe statuses to app-expected statuses
      if (stripeStatus === 'trialing') return 'trial';
      // All other statuses pass through: 'active', 'past_due', 'canceled', etc.
      return stripeStatus;
    };

    // Handle subscription events
    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          const customerId = session.customer as string;
          
          if (!customerId) {
            console.error('Webhook checkout.session.completed: No customer ID in session');
            return res.status(400).json({ error: 'No customer ID in session' });
          }
          
          // Find user by Stripe customer ID
          const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, customerId));
          
          if (!user) {
            console.error(`Webhook checkout.session.completed: User not found for customer ${customerId}`);
            return res.status(404).json({ error: 'User not found for customer ID' });
          }
          
          if (!session.subscription) {
            console.error(`Webhook checkout.session.completed: No subscription in session for user ${user.id}`);
            return res.status(400).json({ error: 'No subscription in checkout session' });
          }
          
          // Retrieve subscription details for trial activation
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          const periodEnd = (subscription as any).current_period_end;
          const tier = (subscription.metadata?.tier || 'premium').toLowerCase();
          const usageResetDate = periodEnd ? new Date(periodEnd * 1000) : undefined;
          
          // Normalize Stripe status to app status
          const appStatus = normalizeSubscriptionStatus(subscription.status);
          
          // Activate trial immediately after checkout
          await storage.updateUserSubscription(user.id, {
            stripeSubscriptionId: subscription.id,
            subscriptionStatus: appStatus, // Normalized: 'trial', 'active', 'past_due', etc.
            subscriptionTier: tier,
            subscriptionEndsAt: periodEnd ? new Date(periodEnd * 1000) : undefined,
            usageResetDate, // Set reset date when resetting count
            monthlyUsageCount: '0', // Reset usage for new subscription
            cancelAtPeriodEnd: 'false', // Clear any previous cancellation flags
          });
          
          console.log(`✓ Trial activated for user ${user.id} (${user.email}) - Status: ${appStatus} (Stripe: ${subscription.status})`);
          break;
        }

        case 'customer.subscription.created':
        case 'customer.subscription.updated': {
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;
          
          // Find user by Stripe customer ID
          const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, customerId));
          
          if (user) {
            const periodEnd = (subscription as any).current_period_end;
            const periodStart = (subscription as any).current_period_start;
            const tier = (subscription.metadata?.tier || 'premium').toLowerCase();
            
            // Calculate next usage reset date (end of current billing period)
            const usageResetDate = periodEnd ? new Date(periodEnd * 1000) : undefined;
            
            // Normalize Stripe status to app status
            const appStatus = normalizeSubscriptionStatus(subscription.status);
            
            await storage.updateUserSubscription(user.id, {
              stripeSubscriptionId: subscription.id,
              subscriptionStatus: appStatus, // Normalized status
              subscriptionTier: tier,
              subscriptionEndsAt: periodEnd ? new Date(periodEnd * 1000) : undefined,
              usageResetDate,
              // Reset usage count if this is a new billing period
              monthlyUsageCount: event.type === 'customer.subscription.updated' ? (user.monthlyUsageCount || '0') : '0',
            });
            
            console.log(`✓ Subscription ${event.type} for user ${user.id} - Status: ${appStatus} (Stripe: ${subscription.status})`);
          }
          break;
        }

        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;
          
          const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, customerId));
          
          if (user) {
            await storage.updateUserSubscription(user.id, {
              subscriptionStatus: 'canceled',
            });
          }
          break;
        }

        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice;
          const customerId = invoice.customer as string;
          
          const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, customerId));
          
          if (user && user.stripeSubscriptionId) {
            // Fetch subscription to get current_period_end for grace period
            const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
            const periodEnd = (subscription as any).current_period_end;
            
            // Set to past_due for grace period with subscription end date
            await storage.updateUserSubscription(user.id, {
              subscriptionStatus: 'past_due',
              subscriptionEndsAt: periodEnd ? new Date(periodEnd * 1000) : undefined,
            });
          }
          break;
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error('Error handling webhook:', error);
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

      // Get user to check for Stripe subscription
      const user = await storage.getUser(userIdToDelete);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Cancel Stripe subscription if active
      if (user.stripeSubscriptionId) {
        try {
          await stripe.subscriptions.cancel(user.stripeSubscriptionId);
          console.log(`Canceled Stripe subscription ${user.stripeSubscriptionId} for user ${userIdToDelete}`);
        } catch (stripeError: any) {
          console.error('Error canceling Stripe subscription:', stripeError);
          // Continue with deletion even if Stripe cancellation fails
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
