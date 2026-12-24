# AGENTS.md — New Life Church of Jesus Christ Philippines (`church-website/`)

This guide gives any AI agent or developer full context on what has been built inside `church-website/`, the exact design decisions agreed upon with the owner, strict do's and don'ts, real asset inventory, and how the standalone `/admin` backend works.

---

## 1. Project Overview & Scope

- **Organization:** **New Life Church of Jesus Christ — Philippines** (`#nlcjcph`, `#newlifekids`)
- **Official Facebook Page:** `https://www.facebook.com/nlcjcp.org` (`@nlcjcp.org`)
- **Public Contact Mobile:** `0906 444 5610`
- **Address:** `Barangay Balugo, Albuera, Leyte, Philippines 6542` *(show cleanly in Directions, `/visit`, and Footer — do **not** spam "Albuera" across hero or section headlines).*
- **Service Schedule:**
  - **Sunday Divine Worship:** Every Sunday, `9:00 AM Onwards`
  - **Mid-Week Night Service:** Wednesday Evenings, `7:00 PM`
- **Confirmed Leadership:**
  - **Bishop:** `Bishop Eldeflor A. Amores`
  - **Pastors:** `Pastor Aldrick John D. Amores`, `Pastor Mario Donato Geraldo`
  - **Ministry Teams:** Worship & Music, New Life Kids, Youth & Young Adults, Hospitality & Media *(full individual roster pending from church).*
- **Giving Details:** GCash / Maya and Bank Transfer fields in `src/data/siteStore.ts` are intentional **placeholders** editable via `/admin` until official treasury details are provided.
- **Workspace Isolation:** `church-website/` is a standalone Vite + React 19 + TypeScript + Tailwind CSS v4 app inside the `newlifestudio` repository. **Never** modify the root Thanksgiving poster app or `broadcast-studio/` when working on the website.

---

## 2. Hard Design Rules (Owner-Approved — Do NOT Regress)

Any agent editing this project **must** follow these strict design rules established through user feedback:

1. **Bright Light Mode Only (No Dark Theme):**
   - Primary surfaces are gallery white (`#FFFFFF`), warm stone (`#F4F3EE`), and soft sage tint (`#EAF2EC`), with crisp charcoal ink (`#101612`), muted slate (`#525E57`), and deep New Life botanical emerald (`#135E3B` / `#0F3F28`) + untouched leaf green (`#60BC67`).
2. **Razor-Sharp `0px` Architectural Geometry (No Rounded-Card SaaS Clutter):**
   - Do **not** use `rounded-2xl`, `rounded-3xl`, `rounded-full` pill cards, or floating rounded bubbles. Keep sharp `0px` architectural edges, clean `1px` hairline rules (`#E3E1DA`), and edge-to-edge editorial photography.
3. **Typography System:**
   - **Display / Headings:** `Bricolage Grotesque` (`700` / `800`, tight `-0.035em` to `-0.04em` tracking).
   - **Body / UI:** `Plus Jakarta Sans` (`400`–`700`).
   - **Tabular Admin Metadata Only:** `IBM Plex Mono`.
   - **Do NOT revert** to `Instrument Serif`, `Cormorant Garamond`, or `Roboto Condensed` (all explicitly rejected by the owner).
4. **Transparent-to-White Minimal Header:**
   - On full-bleed photographic hero routes (`/` and `/about`), `Navbar.tsx` floats transparently over the hero photo with white links and a sharp white `Plan a Visit` button, transitioning to `bg-white/95` on scroll.
   - Do **not** stack clunky e-commerce announcement ribbons or bordered boxes inside the top header.
5. **No 3D Logo / No Three.js Bloat:**
   - Keep `public/assets/logo/new-life-logo.png` strictly in clean 2D. Three.js was intentionally removed.
6. **100% Standalone Philippine Church Identity (No Mother-Church Showcase):**
   - Do **not** showcase Concord/Lexington NC, `nlcjc.org`, Pastor Lawson Whitson, or global bridge sections. This website stands independently for **New Life Church of Jesus Christ Philippines**.
7. **Authentic Copy Only:**
   - Avoid corporate/AI clichés (such as "Seven Pillars of Our Biblical Faith" or repeating "Albuera" in every headline). Keep copy direct, warm, biblical, and natural.
8. **Real Church Photography Only (No Mock / AI-Generated Images):**
   - Never add AI-generated or generic stock church photos. Use the real locally hosted photos downloaded from `facebook.com/nlcjcp.org` inside `public/assets/church/`, or photos uploaded via `/admin` → Photo Manager.
   - Only reuse `new-life-logo.png` from the parent `newlifestudio` repo — do not pull Thanksgiving poster assets into the website.
9. **Standalone Admin Portal (`/admin`):**
   - `/admin` is routed **outside** the public `Navbar`, `Footer`, and `MobileActionDock` in `src/App.tsx`. Keep it completely separate as its own operations console (`newlife admin`).

---

## 3. Authentic Assets Inventory

| Path | Description |
|---|---|
| `public/assets/logo/new-life-logo.png` | Untouched official circular double-leaf New Life Church emblem |
| `public/assets/church/worship-stage.jpg` | Hero — Sunday worship team singing behind the acrylic New Life leaf pulpit |
| `public/assets/church/church-exterior.jpg` | Daylight church building exterior with yellow facade, green gabled canopies, and garden |
| `public/assets/church/worship-pulpit.jpg` | Close-up worship leader singing behind the New Life emblem pulpit |
| `public/assets/church/sanctuary-gathering.jpg` | Full multi-generational congregation gathered inside the main sanctuary |
| `public/assets/church/kids-teachers.jpg` | `#newlifekids` children and Sunday School teachers |
| `public/assets/church/youth-portrait.jpg` | Vertical editorial portrait of smiling church youth in Sunday attire |
| `public/assets/church/fellowship-coffee.jpg` | Church fellowship coffee & hospitality table |
| `public/assets/church/community-hall.jpg` | Candid church family fellowship gathering inside the hall |
| `public/assets/church/congregation-wide.jpg` | Sanctuary hall fellowship & community gathering |
| `public/assets/church/leader-hosting.jpg` | Vertical candid church leader hosting fellowship |

---

## 4. Architecture & File Map

```text
church-website/
├── index.html                           # Loads Bricolage Grotesque, Plus Jakarta Sans, IBM Plex Mono
├── vite.config.ts                       # Vite + React + Tailwind v4 + localFileStorePlugin (/__nlcjc_store)
├── src/
│   ├── App.tsx                          # Separates /admin (standalone) from public shell & MaintenanceOverlay
│   ├── main.tsx                         # Mounts LanguageProvider + SiteStoreProvider + App
│   ├── styles/theme.css                 # Tailwind v4 tokens, 0px editorial utilities, hero scrims
│   ├── context/
│   │   ├── LanguageContext.tsx          # EN / CEB bilingual context (persisted in localStorage)
│   │   └── SiteStoreContext.tsx         # Reactive store synced to localStorage + /__nlcjc_store
│   ├── data/
│   │   ├── churchConfig.ts              # Leadership, ministries, beliefs, photo slot defaults, real links
│   │   ├── scriptures.ts                # 10 verified parallel KJV + Cebuano (OAPD) scriptures
│   │   └── siteStore.ts                 # Schema v1, validation, normalization, defaults, remote/local sync
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Navbar.tsx               # Transparent-over-hero -> frosted-white minimal header + mobile drawer
│   │   │   ├── Footer.tsx               # Editorial footer with weekly times, address, & discreet Staff Portal link
│   │   │   └── MobileActionDock.tsx     # Flush 0px 4-column mobile bottom bar (Visit, Watch, Give, Prayer)
│   │   └── ui/
│   │       ├── EditorialPhotoSlot.tsx   # Renders Admin upload override OR real default Facebook photo
│   │       ├── MaintenanceOverlay.tsx   # Full-screen maintenance view shown when maintenanceMode = true
│   │       ├── Reveal.tsx               # Subtle Framer Motion scroll-in wrapper
│   │       └── ScriptureBanner.tsx      # Interactive KJV / Cebuano daily verse band
│   └── pages/
│       ├── HomePage.tsx                 # Full-bleed worship hero, service dock, exterior diptych, ministry gallery, pastors
│       ├── AboutPage.tsx                # 5-act magazine flow: Exterior Hero, Our Story, Pastors, Emerald DNA, Split Beliefs
│       ├── VisitPage.tsx                # What to Expect, Google Map, & Plan a Visit RSVP (writes to /admin)
│       ├── MinistriesPage.tsx           # /connect & /ministries filterable real-photo grid + Join modal (writes to /admin)
│       ├── WatchPage.tsx                # Official Facebook Live hub (@nlcjcp.org) + weekly highlights
│       ├── GivePage.tsx                 # 2 Cor 9:7 + GCash/Maya, Bank Transfer (copyable), & In-Service tabs
│       ├── PrayerPage.tsx               # Pastoral request form + Community Prayer Wall (writes to /admin)
│       └── AdminPage.tsx                # Standalone Operations Console (sidebar, signups, maintenance, photos, backup)
└── data/site-store.json                 # Gitignored runtime JSON store written atomically by Vite middleware
```

---

## 5. Admin Backend & Persistence Contract

- **Dev & Preview Middleware (`vite.config.ts` → `localFileStorePlugin`):**
  - `GET /__nlcjc_store` returns `{ ok: true, data: SiteStoreState | null }`.
  - `PUT /__nlcjc_store` validates schema (`version === 1`, `signups[]`, `maintenance{}`, `prayerWall[]`), enforces an `8 MB` payload cap (`413`), and performs queued atomic temp-file writes to `church-website/data/site-store.json`.
- **Static Hosting Fallback:** When deployed to static hosts without the Vite middleware (e.g., Vercel/Netlify), `SiteStoreContext` automatically falls back to `localStorage` (`nlcjc_ph_site_store_v2`) and supports full JSON Export / Import backup inside `/admin` → **Backup & Reset**.
- **Public Forms Wired into `/admin`:**
  - `/visit` RSVP → `addSignup({ type: 'visit', ... })`
  - `/connect` / `/ministries` Join modal → `addSignup({ type: 'connect', ... })`
  - `/prayer` submission → `addSignup({ type: 'prayer', ... })` + optional `addPrayerWallEntry(...)`

---

## 6. Commands & Verification

```powershell
cd church-website
npm install
npm run dev          # Local dev server with /__nlcjc_store persistence
npx tsc --noEmit     # Strict TypeScript check
npm run build        # Production build (tsc -b && vite build)
npm run preview      # Local preview server (also mounts /__nlcjc_store)
```

Before concluding any future edits, always verify:
1. `npx tsc --noEmit && npm run build` exits `0`.
2. Zero console/network errors and zero broken `<img>` tags on `/`, `/about`, `/visit`, `/connect`, `/watch`, `/give`, `/prayer`, and `/admin`.
3. `/admin` remains visually isolated (no public header or footer) and Maintenance Mode blocks public routes while keeping `/admin` reachable.
