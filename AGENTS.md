# AGENTS.md — New Life Studio Workspace

This repository contains multiple independent church projects for **New Life Church of Jesus Christ — Philippines**. Keep each app isolated when making changes:

- **`church-website/`** — Public flagship church website & standalone `/admin` Operations Console (Vite + React 19 + TypeScript + Tailwind v4).
  - **Full agent onboarding, design rules, real Facebook photo inventory, and admin backend docs:** see [`church-website/AGENTS.md`](./church-website/AGENTS.md).
- **`broadcast-studio/`** — Local-first OBS & church broadcast control server (`Node.js + Express + Socket.IO + SQLite`). Do not modify when working on `church-website/`.
- **Root (`src/`, `public/`), `radiant-thanksgiving-2026/`, `unspeakable-gift-campaign/`** — 4K TV display & Year-End Thanksgiving campaign apps. Only `public/assets/logo/new-life-logo.png` is shared with `church-website/`.
