# AI Tattoo Design Generator

## Overview

This application is an AI-powered tattoo design generator with a two-step selection workflow. Users can upload reference images and provide text descriptions to generate three on-skin tattoo variations. After selecting their favorite, the system generates print-ready artwork and stencil template versions. The system uses free Gemini AI (via Replit credits) for completely free image generation.

## User Preferences

Preferred communication style: Simple, everyday language.

## Pricing & Business Model

**Single Premium Subscription:**
- **Premium Plan**: $4.99/month - Unlimited AI tattoo designs
- 3-day free trial (card required upfront, not charged until trial ends)
- Grace period for failed payments (users retain access during retry period)
- Users can cancel anytime via account page (retain access until billing period ends)

**Key Features:**
- All active subscribers get unlimited access to AI-powered tattoo generation
- One "design" = full workflow (generate 3 on-skin options + complete with print/stencil)
- Complete creative freedom without monthly limits
- Free Gemini AI generation (via Replit credits)

**Subscription Management:**
- New users start with 3-day free trial
- After trial, users subscribe to premium plan for $4.99/month
- Active subscribers (status: "active") and trial users (status: "trial") get unlimited access
- Grace period for failed payments (status: "past_due")
- Idempotency protection prevents duplicate generation completions
- Tier metadata stored as "premium" in database for backward compatibility

**Payment Processing:**
- Square API for payment processing and subscription management
- Sandbox Location ID: LR0K9PZJ849DZ
- Premium Plan ID: R5XJGDRU6ZAMS3Y6WNAXHGJ3
- Plan Variation ID: UDDJD3JPH3MX453W2374FE6W
- Square Web Payment SDK for secure payment form
- Webhook endpoint: /api/webhook/square for subscription events

**User Experience:**
- Pricing page displays single premium plan with unlimited access
- Account page shows "Premium (Unlimited)" for active subscribers
- Home page displays unlimited access message for active users
- Analytics tracks trial vs active subscriber metrics
- Owner accounts with unlimited access: kalsietattoos@gmail.com, kalsie.lindsey@gmail.com
- Admin access (analytics, user management): kalsietattoos@gmail.com

## System Architecture

### Frontend Architecture

**Framework & Tooling:**
- React 18+ with TypeScript for type-safe component development
- Vite as the build tool and development server
- Wouter for lightweight client-side routing
- TanStack Query (React Query) for server state management and API caching

**UI Design System:**
- shadcn/ui component library with Radix UI primitives for accessible, customizable components
- Tailwind CSS for utility-first styling with custom configuration
- Dark theme aesthetic with neon accent color scheme (hotpink/magenta #ff1493, #ff00ff)
- Typography using Inter (body) and Space Grotesk (headings) from Google Fonts
- Responsive design with mobile-first approach, transforming from multi-column grids to single-column layouts

**Component Structure:**
- Single-page application (SPA) architecture with two-step workflow:
  - Step 1: Input form → 3 on-skin variation selection grid
  - Step 2: Final result display with selected on-skin + print + stencil
- File upload with drag-and-drop interface supporting multiple reference images (up to 10MB per file)
- Optional "Enhance My Prompt" feature: AI-powered button that transforms basic concepts into detailed, professional descriptions optimized for tattoo generation
  - Inline loading state (no blocking overlay)
  - Enhanced text replaces original, but remains editable
  - Graceful degradation on failure (returns original text)
- Selection UI with visual feedback (ring highlight + checkmark on chosen option)
- Download buttons for final designs with blob conversion
- "Start Over" and "Create New Design" buttons for workflow reset
- Toast notifications for user feedback on operations and error recovery

### Backend Architecture

**Server Framework:**
- Express.js for HTTP server and API routing
- TypeScript with ES modules for type safety and modern JavaScript features
- Development mode with hot module replacement via Vite middleware

**API Design:**
- Two-step RESTful workflow:
  - Step 1: `POST /api/generate-initial` - Generate 3 on-skin variations
  - Step 2: `POST /api/complete-generation/:id` - Generate print + stencil for selected variation
- Optional enhancement endpoint: `POST /api/enhance-prompt` - Transform basic concept into detailed description using AI (min 3 chars)
- Multipart form data handling using Multer middleware for file uploads
- In-memory storage buffer for uploaded images (10MB file size limit)
- Request validation using Zod schemas shared between client and server

**AI Integration:**
- Gemini AI via Replit credits for completely free image generation
- gemini-2.0-flash-exp for vision analysis and prompt enhancement
- gemini-2.0-flash-exp-image-1024-001 for image generation:
  - Step 1: Three on-skin realistic preview variations (1024x1024)
  - Step 2: Exact reproduction of selected design in two formats:
    - Print-ready: Selected tattoo isolated on white background with full color
    - Stencil: Black line outline of selected design on white background
- Vision-based reproduction ensures print/stencil match the chosen on-skin design
- Base64 data URL format for direct embedding in frontend
- Parallel image generation within each step for improved performance
- Note: AI reproductions are very close matches but may have minor variations

**Error Handling:**
- Centralized error handling middleware
- Comprehensive logging with timestamps for API requests
- Client-side error boundaries and mutation error handling

### Data Storage Solutions

**Current Implementation:**
- PostgreSQL database using Neon serverless driver
- Interface-based storage pattern (IStorage) with DatabaseStorage implementation
- Session storage using PostgreSQL-backed sessions via connect-pg-simple
- Two primary data models:
  - Users: ID, email (unique), firstName, lastName, profileImageUrl, Square fields (squareCustomerId, squareSubscriptionId), subscription management
  - TattooGenerations: ID, userId, prompt, enhancedPrompt, onSkinOption1-3, selectedOption, printImageUrl, stencilImageUrl, status, timestamp
  - Sessions: sid (primary key), sess (jsonb), expire (timestamp with index)

**Database Schema:**
- Drizzle ORM with PostgreSQL dialect configuration
- UUID primary keys using `gen_random_uuid()`
- Multi-step status tracking (initial/complete)
- Timestamp tracking for generation history
- Square customer and subscription IDs for payment tracking
- Session table for 7-day session persistence

**Authentication & Sessions:**
- Replit Auth (OIDC) for passwordless authentication
- PostgreSQL-backed sessions with 7-day TTL
- Session-based authentication (not token-based) - sessions remain valid for full 7 days
- Cookie configuration: secure=true, httpOnly=true, sameSite=lax (dev)/none (prod), proxy=true
- Critical: `isAuthenticated` middleware trusts session existence, not OIDC token expiration
- Owner account (kalsietattoos@gmail.com) configured with unlimited tier for testing

### External Dependencies

**AI Services:**
- Gemini AI via Replit credits for completely free image generation
- gemini-2.0-flash-exp for vision analysis and prompt enhancement
- gemini-2.0-flash-exp-image-1024-001 for generating tattoo designs
- Base64 data URL format for direct embedding
- Two-step generation: 3 on-skin variations, then print + stencil for selected design

**Database Service (Configured):**
- Neon serverless PostgreSQL for production data persistence
- Connection pooling via @neondatabase/serverless driver
- Drizzle ORM for type-safe database queries and migrations

**Frontend Libraries:**
- Radix UI primitives for 20+ accessible component patterns
- Lucide React for consistent iconography
- date-fns for timestamp formatting
- class-variance-authority and clsx for conditional styling utilities

**Development Tools:**
- Replit-specific plugins for cartographer and dev banner (development only)
- Runtime error overlay for improved debugging
- TypeScript strict mode for maximum type safety
- ESBuild for production server bundling

**Design References:**
- Pinterest-inspired masonry/grid layout for gallery display
- Behance-style portfolio showcase aesthetic
- Midjourney-influenced AI generation workflow and user experience