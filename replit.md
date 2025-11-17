# AI Tattoo Design Generator

## Overview

This application is an AI-powered tattoo design generator that creates three variations of custom tattoo designs based on user input. Users can upload reference images and provide text descriptions, which are then processed using OpenAI's GPT-5 and DALL-E models to generate professional tattoo designs in three formats: realistic on-skin preview, print-ready artwork, and stencil template.

## User Preferences

Preferred communication style: Simple, everyday language.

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
- Single-page application (SPA) architecture with input zone and output gallery sections
- Form handling using React Hook Form with Zod validation
- File upload with drag-and-drop interface supporting multiple reference images (up to 10MB per file)
- Toast notifications for user feedback on operations

### Backend Architecture

**Server Framework:**
- Express.js for HTTP server and API routing
- TypeScript with ES modules for type safety and modern JavaScript features
- Development mode with hot module replacement via Vite middleware

**API Design:**
- RESTful endpoint: `POST /api/generate-tattoo`
- Multipart form data handling using Multer middleware for file uploads
- In-memory storage buffer for uploaded images (10MB file size limit)
- Request validation using Zod schemas shared between client and server

**AI Integration:**
- OpenAI GPT-5 for reference image analysis and prompt enhancement
- Vision API capability to analyze uploaded reference images and generate detailed design descriptions
- DALL-E 3 for generating three distinct tattoo variations:
  - On-skin realistic preview (1024x1024, vivid style)
  - Print-ready artwork (1024x1024, vivid style)
  - Stencil template (1024x1024, natural style for line art)
- Parallel image generation for improved performance

**Error Handling:**
- Centralized error handling middleware
- Comprehensive logging with timestamps for API requests
- Client-side error boundaries and mutation error handling

### Data Storage Solutions

**Current Implementation:**
- In-memory storage using Map data structures for development/testing
- Interface-based storage pattern (IStorage) for future database migration
- Two primary data models:
  - Users: ID, username, password
  - TattooGenerations: ID, prompt, enhancedPrompt, three image URLs, timestamp

**Database Schema (Prepared for PostgreSQL):**
- Drizzle ORM with PostgreSQL dialect configuration
- Schema defined with pgTable for users and tattoo_generations tables
- UUID primary keys using `gen_random_uuid()`
- Timestamp tracking for generation history
- Migration support via drizzle-kit

**Planned Migration:**
- Neon serverless PostgreSQL driver already configured
- Connection string via DATABASE_URL environment variable
- Session storage ready for connect-pg-simple integration
- Schema push command available (`npm run db:push`)

### External Dependencies

**AI Services:**
- OpenAI API (GPT-5 for vision analysis, DALL-E 3 for image generation)
- API key authentication via OPENAI_API_KEY environment variable
- Vision API for multi-modal input (text + images)
- Three separate DALL-E calls per generation request for design variations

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