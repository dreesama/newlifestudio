# New Life Church of Jesus Christ — Philippines (`church-website`)

Official website & standalone operations console for **New Life Church of Jesus Christ Philippines** (`#nlcjcph`).

## Quick Start

```powershell
cd church-website
npm install
npm run dev
```

- **Public Website:** `/` (`/about`, `/visit`, `/connect`, `/watch`, `/give`, `/prayer`)
- **Standalone Admin Portal:** `/admin` (manage signups/RSVPs, toggle Maintenance Mode, edit service schedules/giving details, replace photos, moderate Prayer Wall, and export/import JSON backups)

## Stack

- **Vite 6 + React 19 + TypeScript 5.7 + Tailwind CSS v4**
- **Typography:** `Bricolage Grotesque` + `Plus Jakarta Sans` + `IBM Plex Mono` (Admin)
- **Bilingual Support:** English (`EN`) & Cebuano (`CEB`), including parallel KJV & Cebuano scriptures
- **Storage:** Local file-backed persistence (`vite.config.ts` → `data/site-store.json`) with `localStorage` fallback and JSON backup/restore

For architecture rules, design standards, and agent onboarding details, see [AGENTS.md](./AGENTS.md).
