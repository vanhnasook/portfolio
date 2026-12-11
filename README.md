# Story Portfolio — Vanhnasook Chanthamith

Humo-inspired **7-Slide Creative Editorial Storytelling Portfolio** built with **Astro 5**, **TypeScript**, **Tailwind CSS 4**, **GSAP ScrollTrigger**, **Lenis**, **sharp**, and **Vitest** — starring Vanhnasook's real face creatively on every single slide.

## Key Features
- **4 Authentic Studio Portrait Art Treatments (Zero Face Drift):** Built from `E:\Workspace\SoftwareDevelopment\portfolio\portrait.jpg` via `tools/portrait/cutout.py`, `tools/portrait/generate-variants.py`, and `tools/portrait/encode-avif.mjs`:
  - `Warm Studio` (`vanhnasook-cutout`): Full-color warm editorial bust cutout
  - `CMYK Halftone` (`vanhnasook-halftone`): 38° Swiss magazine pop-art halftone dot screen
  - `Riso Orange` (`vanhnasook-duotone`): 3-stop Espresso → Vermilion → Cream Risograph print
  - `Broadcast Noir` (`vanhnasook-noir`): 35mm silver-gelatin cinema monochrome
  - `Mini Face Badge` (`vanhnasook-badge`): Crisp 240×240 avatar for the 7-Slide Story Rail, Director Companion Pill, and "Director's Pick" seals
- **Vanhnasook's Face on All 7 Creative Slides:**
  1. **Slide 01 (`#hero`) — Editorial Magazine Cover:** 3D sandwich typography (`VANHNASOOK` behind → 3D pointer-tilting portrait → outlined `STORYTELLER` across shoulders), rotating sunburst SVG seal, and live **4-Lens Studio Switcher**.
  2. **Slide 02 (`#story`) — 35mm Cinema Filmstrip:** Real sprocket-holed filmstrip with timecode & 3 interactive era portrait stocks (`Wayha Studio` / `Broadcast Noir` / `Riso Origin`) synced with the 10+ year timeline.
  3. **Slide 03 (`#recipe`) — "Inside My Head" Creative Brain:** CMYK Halftone portrait centered inside a rotating blueprint reticle wired to all 4 discipline cards & Humo 5-pip visual meters.
  4. **Slide 04 (`#works`) — Art Director's Exhibition Wall:** Curator Wax-Seal Portrait + live Director Speech Bubble reacting to every category filter (`44` real artworks) + circular face-seal "PICK" badges.
  5. **Slide 05 (`#video-reels`) — Broadcast CAM-A Control Room:** Espresso broadcast suite with SMPTE calibration bars and a scanlined CRT Camera Viewfinder starring the 35mm Noir portrait + live hover telemetry across 4 local MP4 reels & 8 films.
  6. **Slide 06 (`#why`) — 3D Kinetic Statement Face Sandwich + Polaroid FAQ Host:** Giant scrolling Vermilion claims sandwiching Vanhnasook's portrait between foreground & background tracks + sticky Polaroid Q&A Host card updating live as each FAQ opens.
  7. **Slide 07 (`#contact`) — Vientiane Airmail Postage Stamp + Grand Finale Peek Loop:** Perforated Riso-to-Full-Color hover-reveal postage stamp portrait with rotating postmark + playful portrait emerging over the giant footer wordmark.
- **Right-Edge 7-Slide Story Rail & Live Director Companion Pill:** Step slide-by-slide (`01/07` → `07/07`) with live bilingual commentary.
- **3D Scroll Landing Page (`/landing`):** Dedicated 3D video-rig landing route with 360° scroll rotation + desktop pointer-reactive 3D tilt, mobile top-right header-pocket dock (zero card overlap), accessible mobile drawer, `< 3 MB` mobile hero video (`portrait-3d-loop-mobile.mp4`), interactive services/works lightbox, and bilingual `LO`/`EN` Contact Action form — bidirectionally linked with `/`.
- **Bilingual (`LO` / `EN`), Contact Action Security & Accessibility:** Instant `LO`/`EN` toggle, `POST /_actions/contact` (Zod + honeypot + rate limit + CSRF + preview fallback), scroll-preserving Lightbox/Video modal, and complete `prefers-reduced-motion: reduce` support.

## Setup & Commands

```powershell
cd E:\Workspace\SoftwareDevelopment\story-portfolio
pnpm install
```

### Regenerate Portrait Cutout & Art Variants (Optional)
```powershell
pnpm assets:portrait
pnpm assets:variants
```

### Development Server
```powershell
pnpm dev
# Open http://localhost:4321
```

### Verification (Unit Tests, Type Check, Production Build, Live Smoke Test)
```powershell
pnpm test
pnpm check
pnpm build
pnpm test:smoke
```

### Run Production Standalone Server
```powershell
pnpm start
# Serves dist/server/entry.mjs on http://localhost:4321
```

## Environment Variables
Copy `.env.example` to `.env` if you want live email delivery via Resend:
- `RESEND_API_KEY`: Optional. When omitted, `POST /_actions/contact` runs in validated preview mode.
- `CONTACT_TO_EMAIL`: Recipient email (defaults to `vanhnasook@gmail.com`).
- `CONTACT_FROM_EMAIL`: Verified Resend sender address.
- `SITE_HOST`: Production hostname added to Astro's `security.allowedDomains`.
