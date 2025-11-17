# Landing Page Setup Instructions

This standalone HTML file (`landing-page.html`) is ready to use on any website or hosting platform.

## Quick Start

1. **Copy the HTML file** to your website hosting or embed it in your site builder
2. **Add your three screenshot images** (see below)
3. **Update the app URL** to link to your Replit app
4. You're done!

---

## Step 1: Add Your Screenshot Images

The landing page needs three images showing your workflow:

### Image 1: Describe Your Vision (Step 1)
- **Filename**: `step1-screenshot.jpg`
- **Source**: Use the image `IMG_1892_1763415708452.jpeg` from your attached assets
- **Shows**: The input form with reference roses and detailed prompt text

### Image 2: Choose Your Favorite (Step 2)
- **Filename**: `step2-screenshot.jpg`
- **Source**: Use the image `12598220-E8DA-46BE-BBE9-B6030C19BEE8_1763415708452.jpeg` from your attached assets
- **Shows**: The three on-skin variation options labeled "OPTION 1", "OPTION 2", "OPTION 3"

### Image 3: Download & Print (Step 3)
- **Filename**: `step3-screenshot.jpg`
- **Source**: Use the image `E4899184-4F4A-4716-981F-BE70FF4AE978_1763415708452.jpeg` from your attached assets
- **Shows**: The complete final result with on-skin, print-ready, and stencil versions

### How to Add Images

**Option A: Upload to Same Folder**
Place the three images in the same folder as `landing-page.html` and rename them:
- `IMG_1892_1763415708452.jpeg` → `step1-screenshot.jpg`
- `12598220-E8DA-46BE-BBE9-B6030C19BEE8_1763415708452.jpeg` → `step2-screenshot.jpg`
- `E4899184-4F4A-4716-981F-BE70FF4AE978_1763415708452.jpeg` → `step3-screenshot.jpg`

**Option B: Use Full Image URLs**
If you host images elsewhere, replace the image src in the HTML:
```html
<!-- Change this: -->
<img src="step1-screenshot.jpg" alt="...">

<!-- To this: -->
<img src="https://yoursite.com/images/step1-screenshot.jpg" alt="...">
```

---

## Step 2: Update Your App URL

Find all instances of `YOUR_APP_URL` in the HTML file and replace with your actual Replit app URL.

**Find these lines (there are 3):**
```html
<a href="YOUR_APP_URL/pricing" class="cta-button outline">Start Free Trial</a>
```

**Replace with your Replit URL:**
```html
<a href="https://your-app-name.replit.app/pricing" class="cta-button outline">Start Free Trial</a>
```

Or use your custom domain if you have one:
```html
<a href="https://yourdomain.com/pricing" class="cta-button outline">Start Free Trial</a>
```

---

## Where to Use This

### Embed in Website Builders
- **Wix**: Use HTML element/embed code widget
- **Squarespace**: Add a code block
- **WordPress**: Use HTML block or custom HTML widget
- **Webflow**: Add custom code component

### Host Standalone
Upload to any web host:
- Upload `landing-page.html` + 3 screenshot images
- Access via: `yoursite.com/landing-page.html`
- Can rename to `index.html` for homepage

### Add to Your Own Site
Copy the HTML content and paste it into your existing website template.

---

## Customization Tips

### Change Colors
The dark theme with neon pink accents uses CSS variables. Find this section in the `<style>` tag:

```css
:root {
    --background: hsl(0, 0%, 7%);
    --primary: hsl(330, 100%, 60%);  /* Neon pink */
    /* ... other colors ... */
}
```

### Change Fonts
Currently uses "Lora" serif font from Google Fonts. To change:
1. Update the Google Fonts link in `<head>`
2. Update `--font-serif` CSS variable

### Modify Pricing
Find the pricing cards section and edit:
- Price amounts
- Feature lists
- Plan names/descriptions

---

## Testing

1. Open `landing-page.html` in your browser locally
2. Check that all three screenshots display
3. Verify all "Start Free Trial" buttons link to your app
4. Test on mobile (resize browser window)

---

## Support

The HTML file is fully self-contained with:
- ✅ Embedded CSS (no external stylesheets needed)
- ✅ SVG icons (no icon library needed)
- ✅ Mobile responsive design
- ✅ Dark theme matching your app
- ✅ SEO meta tags included

Just add your images and app URL - that's it!