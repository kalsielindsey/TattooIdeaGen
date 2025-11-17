# Tattoo Design Generator - Design Guidelines

## Design Approach: Reference-Based (Creative/Visual App)

**Primary References:** Pinterest (image grid/masonry), Behance (portfolio showcase), Midjourney interface (AI generation workflow)
- Creative, dark-themed aesthetic with neon accent highlights
- Focus on visual output showcase and immersive generation experience

## Core Design Principles

1. **Dark Canvas Philosophy:** Deep backgrounds (#0a0a0a to #111) to make generated tattoo artwork pop with maximum contrast
2. **Neon Accent System:** Hotpink/magenta (#ff1493, #ff00ff) as primary accent for CTAs, borders, and glow effects
3. **Gallery-First Layout:** Prioritize large, high-quality image display areas for the three tattoo variations

## Layout Architecture

### Spacing System
Use Tailwind units: **4, 6, 8, 12, 16, 20** for consistent rhythm
- Component padding: p-8 to p-12
- Section spacing: py-16 to py-20
- Card gaps: gap-6 to gap-8

### Page Structure (Single-Page Application)

**Upper Section - Input Zone:**
- Max-width container (max-w-6xl) centered
- Two-column layout on desktop (lg:grid-cols-2 gap-8)
  - Left: File upload drag-and-drop zone
  - Right: Prompt text area
- Stack to single column on mobile

**Lower Section - Output Gallery:**
- Full-width container (max-w-7xl)
- Three-column equal grid (lg:grid-cols-3 gap-6)
- Each column displays one variation with label and download button
- Stack to single column on mobile

## Typography Hierarchy

**Fonts:** 
- Primary: Inter (Google Fonts) - clean, modern sans-serif
- Accent: Space Grotesk (Google Fonts) - for headings/labels

**Scale:**
- H1 (Main Title): text-4xl md:text-5xl, font-bold, tracking-tight
- H2 (Section Labels): text-2xl, font-semibold
- Body/Input: text-base to text-lg
- Helper Text: text-sm, opacity-70
- Labels (Variation Names): text-xs uppercase tracking-wide

## Component Library

### File Upload Zone
- Large drag-and-drop area (min-h-64) with dashed border (#ff00ff at 30% opacity)
- Centered icon (upload cloud from Heroicons, size-16)
- "Drag photos here or click to browse" text
- Hover state: border solid, background subtle glow
- Preview thumbnails grid (grid-cols-4 gap-4) showing uploaded images with remove (X) buttons

### Text Prompt Area
- Textarea with min-h-48
- Dark background (#1a1a1a) with subtle neon border on focus
- Placeholder: "Describe your tattoo concept in detail..."
- Character counter in bottom-right corner

### Generate Button
- Full-width on mobile, centered on desktop (max-w-md)
- Large padding (px-12 py-4)
- Hotpink background with glow effect (box-shadow: 0 0 30px #ff00ff80)
- Bold uppercase text "Generate All Variations"
- Disabled state when no prompt entered (opacity-50, no glow)

### Loading State
- Full-screen overlay (backdrop-blur-sm)
- Centered spinner with three pulsing dots in hotpink
- Progress text: "Generating your tattoo designs..."
- Semi-transparent dark background

### Image Gallery Cards
Each variation card contains:
- Large image container (aspect-square or aspect-[3/4])
- Image fills container with object-cover, rounded-xl
- Overlay gradient on hover (from transparent to #00000080)
- Label bar at bottom (absolute positioning):
  - Variation name: "On Skin" / "Print Ready" / "Stencil"
  - Dark background with blur (bg-black/80 backdrop-blur-md)
  - Download icon button (Heroicons arrow-down-tray)

### Download Buttons
- Icon-only (size-6) on each card's label bar
- Hotpink on hover with scale transform
- SVG download icon from Heroicons

## Color Palette

**Backgrounds:**
- Page: #0a0a0a
- Cards/Containers: #1a1a1a
- Input Fields: #222222

**Accents:**
- Primary (Hotpink): #ff1493
- Glow: #ff00ff with opacity variations (20%, 50%, 80%)
- Borders: #333333 (default), #ff00ff (active/focus)

**Text:**
- Primary: #ffffff
- Secondary: #cccccc
- Muted: #888888

## Images

**Hero Section: NO traditional hero image**
Instead, use an alternative approach:
- **Immediate Upload CTA:** Open with the drag-and-drop zone as the hero focal point
- Large heading above: "AI Tattoo Design Generator"
- Subheading: "Upload references, describe your vision, get three professional variations"

**Gallery Placeholder Images:**
When no designs generated yet, show placeholder wireframes in the three-column grid illustrating each variation type with icon representations

## Accessibility

- All upload zones keyboard accessible (Enter/Space to trigger file dialog)
- Focus visible states with hotpink rings (ring-2 ring-pink-500)
- Alt text for all generated images: "AI generated tattoo design - [variation type]"
- ARIA labels on icon buttons: "Download [variation name]"
- Loading announcements for screen readers

## Visual Enhancements

- Subtle scanline texture overlay on page background (CSS gradient animation)
- Glow animations on focus states (transition-all duration-300)
- Card hover lift effect (transform scale-105)
- Smooth fade-in for generated images (opacity transition)

## Mobile Considerations

- Stack all layouts to single column below md breakpoint
- Larger touch targets (min 44px) for upload zone and buttons
- Sticky generate button at bottom of viewport after scrolling past inputs
- Swipeable gallery on mobile for three variations