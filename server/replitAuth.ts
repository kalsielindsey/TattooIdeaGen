import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";

// Emails with unlimited access (owner accounts)
const UNLIMITED_ACCESS_EMAILS = [
  'kalsietattoos@gmail.com',
  'kalsie.lindsey@gmail.com',
];

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  const isProduction = process.env.NODE_ENV === "production";
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    proxy: true,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: isProduction ? "none" : "lax",
      maxAge: sessionTtl,
      path: "/",
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(
  claims: any,
) {
  const userId = claims["sub"];
  const existingUser = await storage.getUser(userId);
  
  // New users start with no subscription - they must enter payment info to get trial
  await storage.upsertUser({
    id: userId,
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
    subscriptionStatus: existingUser?.subscriptionStatus || null,
    subscriptionTier: existingUser?.subscriptionTier || null,
    trialEndsAt: existingUser?.trialEndsAt || null,
  });
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    await upsertUser(tokens.claims());
    verified(null, user);
  };

  // Keep track of registered strategies
  const registeredStrategies = new Set<string>();

  // Helper function to ensure strategy exists for a domain
  const ensureStrategy = (domain: string) => {
    const strategyName = `replitauth:${domain}`;
    if (!registeredStrategies.has(strategyName)) {
      const strategy = new Strategy(
        {
          name: strategyName,
          config,
          scope: "openid email profile offline_access",
          callbackURL: `https://${domain}/api/callback`,
        },
        verify,
      );
      passport.use(strategy);
      registeredStrategies.add(strategyName);
    }
  };

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, (err: any, user: any, info: any) => {
      if (err) {
        console.error("[Auth Callback] Error:", err);
        return res.redirect("/api/login");
      }
      if (!user) {
        console.error("[Auth Callback] No user returned. Info:", info);
        return res.redirect("/api/login");
      }
      req.logIn(user, (loginErr) => {
        if (loginErr) {
          console.error("[Auth Callback] Login error:", loginErr);
          return res.redirect("/api/login");
        }
        console.log("[Auth Callback] Success! Session ID:", req.sessionID);
        return res.redirect("/");
      });
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const user = req.user as any;
  
  // If we have token expiration info and a refresh token, try to refresh when needed
  if (user.expires_at && user.refresh_token) {
    const now = Math.floor(Date.now() / 1000);
    if (now > user.expires_at) {
      try {
        const config = await getOidcConfig();
        const tokenResponse = await client.refreshTokenGrant(config, user.refresh_token);
        updateUserSession(user, tokenResponse);
      } catch (error) {
        console.warn("[Auth] Token refresh failed, but session is still valid:", error);
        // Don't fail auth - the session is still valid even if token refresh fails
      }
    }
  }
  
  return next();
};

// Middleware to check if user has active subscription or trial
export const hasActiveSubscription: RequestHandler = async (req, res, next) => {
  const sessionUser = req.user as any;
  
  if (!req.isAuthenticated() || !sessionUser?.claims?.sub) {
    return res.status(401).json({ message: "Please log in to continue" });
  }

  const userId = sessionUser.claims.sub;
  const user = await storage.getUser(userId);

  if (!user) {
    return res.status(401).json({ message: "User not found" });
  }

  // Grant unlimited access to owner accounts
  if (user.email && UNLIMITED_ACCESS_EMAILS.includes(user.email.toLowerCase())) {
    return next();
  }

  const now = new Date();
  const status = user.subscriptionStatus;

  // Allow access if:
  // 1. Active subscription
  // 2. Trial period hasn't expired
  // 3. Past_due (grace period) AND grace period hasn't expired
  if (
    status === "active" ||
    (status === "trial" && user.trialEndsAt && user.trialEndsAt > now) ||
    (status === "past_due" && user.subscriptionEndsAt && user.subscriptionEndsAt > now)
  ) {
    return next();
  }

  return res.status(403).json({ 
    message: "Subscription required",
    subscriptionStatus: status,
    trialEnded: status === "trial" && user.trialEndsAt && user.trialEndsAt <= now
  });
};

// Middleware to check if user has remaining usage based on their tier
export const hasRemainingUsage: RequestHandler = async (req, res, next) => {
  const sessionUser = req.user as any;
  
  if (!req.isAuthenticated() || !sessionUser?.claims?.sub) {
    return res.status(401).json({ message: "Please log in to continue" });
  }

  const userId = sessionUser.claims.sub;
  const user = await storage.getUser(userId);

  if (!user) {
    return res.status(401).json({ message: "User not found" });
  }

  // Grant unlimited access to owner accounts
  if (user.email && UNLIMITED_ACCESS_EMAILS.includes(user.email.toLowerCase())) {
    return next();
  }

  const now = new Date();
  const status = user.subscriptionStatus?.toLowerCase() || 'trial';

  // All active subscribers and trial users get unlimited access
  // Allow access if:
  // 1. Active subscription (unlimited)
  // 2. Trial period hasn't expired (unlimited during trial)
  // 3. Past_due (grace period) AND grace period hasn't expired (unlimited during grace)
  if (
    status === "active" ||
    (status === "trial" && user.trialEndsAt && user.trialEndsAt > now) ||
    (status === "past_due" && user.subscriptionEndsAt && user.subscriptionEndsAt > now)
  ) {
    return next();
  }

  // Subscription required or trial expired
  return res.status(403).json({ 
    message: status === "trial" 
      ? "Free trial expired. Subscribe to continue creating designs."
      : "Active subscription required to create designs.",
    subscriptionStatus: status,
    trialEnded: status === "trial" && user.trialEndsAt && user.trialEndsAt <= now
  });
};

// Middleware to check if user is admin (only kalsietattoos@gmail.com)
export const isAdmin: RequestHandler = async (req, res, next) => {
  const sessionUser = req.user as any;
  
  if (!req.isAuthenticated() || !sessionUser?.claims?.sub) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const userId = sessionUser.claims.sub;
  const user = await storage.getUser(userId);

  if (!user || user.email !== 'kalsietattoos@gmail.com') {
    return res.status(403).json({ message: "Admin access required" });
  }

  return next();
};
