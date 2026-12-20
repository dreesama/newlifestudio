# New Life Church of Jesus Christ — Year-End Thanksgiving 2026
## **THE UNSPEAKABLE GIFT** — 16:9 Widescreen Campaign & Motion-Ready Architecture

**Style:** Cinematic Fine Art + Modern Editorial  
**Primary Aspect Ratio:** 16:9 Widescreen Landscape (`3840 × 2160` 4K UHD Master / `1920 × 1080` Full HD)  
**Event:** Year-End Thanksgiving 2026  
**Date:** Sunday, December 20, 2026  
**Organization:** New Life Church of Jesus Christ  

> *“A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.”*  
> **“Thanks be unto God for his unspeakable gift.”** — **2 Corinthians 9:15 (KJV)**

---

## Creative Direction & Visual Storytelling

Built as an art-directed biblical film campaign rather than a church announcement template, the primary 16:9 composition unites **the Promise** (distant ancient Bethlehem under a quiet celestial light through an arched limestone window), **the Manifestation** (an intimate, natural-light Caravaggio-inspired manger scene), and **the Response** (warm, reverent amber atmosphere inviting gratitude).

- **Palette:** Deep midnight brown (`#17120E`), charcoal (`#0D0B09`), muted earthy forest shadows (`#1D271E`), warm ivory (`#FAF5EB`), antique gold (`#CFAF78`), soft amber (`#E0AE66`), and restrained official **New Life green** (`#60BC67`) echoing the untouched official church logo.
- **Typography:** Locally bundled **Cormorant Garamond** (editorial display serif for `THE UNSPEAKABLE GIFT`, tagline, and KJV scripture) paired with **Inter** (clean tracked uppercase sans-serif for organization identity, event title, citations, and date).
- **Widescreen Hierarchy:** Asymmetrical left-anchored editorial grid over natural limestone shadow negative space inside strict 5% TV overscan safe margins (`96 px` horizontal / `54 px` vertical), keeping the illuminated focal scene unobstructed on the right.

### Three Central Messages (Supporting Presentation Frames & Motion Chapters)

To keep the primary opening poster serene and effortlessly readable from sanctuary distances, the three central messages are built into matching 16:9 presentation frames and the Stage 2 Remotion sequence:

1. **01 — THE GIFT WAS PROMISED** (`Isaiah 9:6`) — *God’s plan of redemption was established long before Bethlehem.*
2. **02 — THE GIFT WAS MANIFESTED** (`John 1:14`) — *The Word became flesh. God manifested Himself in human form.*
3. **03 — THE GIFT MUST BE RECEIVED WITH GRATITUDE** (`Colossians 2:6–7`) — *Having received Christ, we must walk in Him, rooted in faith and overflowing with thanksgiving.*

---

## Interactive Studio Review & Preview

From inside `unspeakable-gift-campaign/`:

```bash
npm run dev
```

*(Uses the existing workspace `node_modules` cleanly; run `npm install` only if moving this directory standalone.)*

The Studio Review shell lets you switch between:
- **Master Poster** (`THE UNSPEAKABLE GIFT` primary 16:9 key art)
- **01 Promised / 02 Manifested / 03 Gratitude** (supporting 16:9 chapter presentation frames)
- **960×540 / 70% / 1920×1080** (sanctuary-distance & full-scale inspection)
- **5% Safe** (toggleable dashed TV overscan margin guide)
- **Motion Scrub** (26-second / 1560-frame `60 FPS` preview of the 3-chapter Remotion sequence)

---

## Exporting High-Resolution PNGs & Print-Ready PDF

```bash
npm run export
```

Outputs all verified deliverables into `exports/`:

| File | Resolution / Format | Intended Use |
|---|---|---|
| `exports/new-life-thanksgiving-2026-4k-3840x2160.png` | `3840 × 2160` PNG (4K UHD, sRGB) | Primary 4K church television & LED wall master |
| `exports/new-life-thanksgiving-2026-1920x1080.png` | `1920 × 1080` PNG (Full HD, sRGB) | Standard 1080p sanctuary display & presentation slide |
| `exports/new-life-thanksgiving-2026-960x540-preview.png` | `960 × 540` PNG | Reduced distance-readability preview |
| `exports/new-life-thanksgiving-2026-16x9.pdf` | `20 × 11.25 in` (16:9, embedded vector fonts) | Print-ready widescreen handout / display PDF |
| `exports/chapter-promised-1920x1080.png` | `1920 × 1080` PNG | Chapter 01 presentation frame (Isaiah 9:6) |
| `exports/chapter-manifested-1920x1080.png` | `1920 × 1080` PNG | Chapter 02 presentation frame (John 1:14) |
| `exports/chapter-gratitude-1920x1080.png` | `1920 × 1080` PNG | Chapter 03 presentation frame (Colossians 2:6–7) |

To export only the primary poster:

```bash
node scripts/export-deliverables.mjs poster
```

---

## Modular Architecture (Motion-Ready for Stage 2 Remotion)

Every visual element is independently accessible and driven by shared design tokens (`src/tokens/designTokens.ts`):

- `src/components/layers/BackgroundImageryLayer.tsx` — Full-bleed 16:9 biblical cinematography with camera transform props (`scale`, `translateX`, `translateY`, `opacity`)
- `src/components/layers/EnvironmentalDepthLayer.tsx` — Sculpted midnight-brown & muted forest chiaroscuro depth gradients
- `src/components/layers/LightingOverlayLayer.tsx` — Restrained ambient candlelight & celestial light overlays
- `src/components/layers/FilmGrainLayer.tsx` — Fine-art 35mm organic monochrome grain
- `src/components/layers/BrandIdentityLayer.tsx` — Official untouched New Life Church logo & organization title
- `src/components/layers/TypographyHeadlineLayer.tsx` — Event eyebrow, monumental serif title (`THE UNSPEAKABLE GIFT`), hairline rule, and tagline
- `src/components/layers/ScriptureReferenceLayer.tsx` — Main scripture (`2 Corinthians 9:15 KJV`)
- `src/components/layers/EventInfoLayer.tsx` — Authoritative event date (`SUNDAY, DECEMBER 20, 2026`)
- `src/components/PosterCanvas.tsx` & `src/components/ChapterFrameCanvas.tsx` — Composable 16:9 frame masters
- `src/motion/ThanksgivingSequence.tsx` & `src/motion/animationConfig.ts` — Deterministic 60 FPS, 3-chapter + finale Remotion-ready sequence (`1560 frames / 26s`, designed for a piano-led worship / cinematic instrumental score)

### Stage 2 Remotion Integration (Pending Poster Approval)

Once this static poster master is approved, mount `ThanksgivingSequence` inside a Remotion `<Composition width={1920} height={1080} fps={60} durationInFrames={1560} />` (or `2×` scale for `3840 × 2160` 4K UHD) passing Remotion's `useCurrentFrame()` into `frame`, paired with a reverent piano-led instrumental track resolving naturally with the final frame.
