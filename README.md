# New Life Church of Jesus Christ — Year-End Thanksgiving 2026 (16:9 4K Television Display)

**Event:** 2026 Year-End Thanksgiving  
**Date & Venue:** December 20, 2026 at Balugo, Albuera  
**Theme:** **THE UNSPEAKABLE GIFT**  
**Tagline:** *“A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.”*  
**Main Scripture:** *“Thanks be unto God for his unspeakable gift.”* — **2 Corinthians 9:15 (KJV)**

A broadcast-grade **16:9 widescreen church television campaign** built with React, TypeScript, CSS, custom procedural Canvas shaders, and 3D SVG specular lighting. Engineered for sanctuary displays in **4K UHD (`3840 × 2160`)** and **Full HD (`1920 × 1080`)** with strict **5% TV overscan safe margins** (`96 px` H / `54 px` V) and **9 independently animatable layers** ready for Stage 2 Remotion 60 FPS video production.

---

## Visual & Shader Highlights

- **Procedural Volumetric Light & Dust Mote Shader (`VolumetricShaderLayer.tsx`):** Supersampled natively at `3840 × 2160` (`2×`), generating 18 optically blurred radial volumetric god-rays, a heavenly sunrise corona bloom, an anamorphic golden horizon light-streak, and 58 deterministic depth-of-field golden dust motes & bokeh particles driven by `shaderTime` for smooth 60 FPS Remotion animation.
- **3D Specular Metallic Emerald Title Shader (`HeadlineLayer.tsx`):** Multi-pass 3D extruded New Life Emerald (`Archivo Black`) with overhead `<feSpecularLighting>` sun glints on `YEAR-END`, paired with sweeping `Alex Brush` calligraphy (`2026` & `Thanksgiving`) matching your church's celebratory poster spirit.
- **24K Brushed Gold Metallic Theme Shader (`SupportingStatementLayer.tsx`):** Dimensional gold-to-ivory specular SVG typography on `THE UNSPEAKABLE GIFT`, paired with `Playfair Display` Bold Italic scripture and a translucent gold-trimmed 3-pillar broadcast lower-third bar.
- **Official New Life Logo:** Untouched circular green emblem (`92 × 92 px`) cleanly integrated top-left inside the 5% TV safe zone.

---

## Quick Start & Interactive TV Review

```bash
npm install
npm run dev
```

Inside the Studio TV Review shell you can toggle:
- **Script Font:** `Alex Brush` (default) / `Great Vibes` / `Kaushan`
- **Landscape Scene:** `Golden Sunrise 4K` (default) / `Golden Forest`
- **Contrast Grade:** `Radiant` / `Deep`
- **TV Scale:** `960×540 TV` (distance check) / `70%` / `100%`
- **5% Safe:** Toggleable dashed TV overscan margin guide (`96 px` H / `54 px` V)
- **Motion Scrub:** 18-second / 1080-frame (`60 FPS`) Remotion preview timeline

---

## Exporting 4K UHD, Full HD & 16:9 PDF Deliverables

```bash
npm run export
```

Outputs three verified files into `exports/`:

| File | Resolution / Format | Intended Use |
|---|---|---|
| `exports/new-life-thanksgiving-2026-4k-3840x2160.png` | `3840 × 2160` PNG (4K UHD, sRGB) | Primary 4K church television / LED wall master |
| `exports/new-life-thanksgiving-2026-1920x1080.png` | `1920 × 1080` PNG (Full HD, sRGB) | Standard 1080p sanctuary TV & presentation slide |
| `exports/new-life-thanksgiving-2026-16x9.pdf` | `20 × 11.25 in` (16:9, embedded vector fonts) | Widescreen display / handout PDF |

Optional CLI flags: `node scripts/export-deliverables.mjs [layout=radiant|editorial] [scene=sunrise|forest] [script=alex|greatvibes|kaushan] [outDir]`.

---

## Stage 2 — Remotion 16:9 Motion Production

Once this static 16:9 television master is approved, `src/motion/ThanksgivingSequence.tsx` can be mounted directly inside a Remotion `<Composition width={1920} height={1080} fps={60} durationInFrames={1080} />` (or scaled 2× for `3840 × 2160` 4K UHD) by passing Remotion's `useCurrentFrame()` into its `frame` prop—driving the camera drift, volumetric god-ray shimmer, floating golden motes, and staggered typography reveals deterministically.
