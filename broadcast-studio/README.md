# New Life Broadcast Studio

Local-first church broadcast control system for **New Life Church of Jesus Christ**, engineered for two-laptop production without replacing or disturbing EasyWorship on Laptop 2.

## Architecture

- **Laptop 1 (Broadcast Machine):** Runs OBS Studio and hosts **New Life Broadcast Studio** (`Node.js + Express + Socket.IO + SQLite` on port `3000`).
- **Laptop 2 (Church Presentation Machine):** Continues running EasyWorship for the congregation while opening the operator dashboard in a browser via Laptop 1's LAN IP (e.g. `http://192.168.1.55:3000` — never `localhost`).
- **Persistent OBS Renderers:** OBS Studio loads local Browser Sources (`http://127.0.0.1:3000/...`). Refreshing or closing the operator dashboard never clears active lyrics, slides, graphics, or countdowns.

## Quick Start (Production Mode on Laptop 1)

1. Double-click `start-studio.bat`, **or** run in terminal from `broadcast-studio/`:
   ```powershell
   npm.cmd run build
   npm.cmd start
   ```
2. Open the Operator Studio on Laptop 1: `http://127.0.0.1:3000`
3. Open the Operator Studio on Laptop 2 using Laptop 1's LAN IP shown in the console and in **Settings** (currently detected: `http://192.168.1.55:3000`).

### Development Mode (Hot Reload)
Run two terminals inside `broadcast-studio/`:
- Backend: `npm.cmd run dev:server` (port `3000`)
- Frontend: `npm.cmd run dev:client` (port `5173`, proxies `/api`, `/media`, and `/socket.io` to `3000`)

## OBS Studio Browser Sources (1920 × 1080)

Add these Browser Sources inside OBS Studio on Laptop 1 (leave **"Refresh browser when scene becomes active" UNCHECKED**):

| Source Name | URL | Notes |
|---|---|---|
| Livestream Lyrics (2-Line) | `http://127.0.0.1:3000/lyrics/live` | Transparent background over live camera |
| Preaching Slides (Canva PDF) | `http://127.0.0.1:3000/presentation/live` | Dedicated live output (separate from dashboard preview) |
| Scripture (KJV) | `http://127.0.0.1:3000/scripture/live` | Transparent lower-third or full-screen card |
| Pre-Service Countdown | `http://127.0.0.1:3000/countdown/live` | Server-synced timer; continues even if dashboard closes |
| Graphics & Transitions | `http://127.0.0.1:3000/graphics/live` | Lower thirds, Welcome, Announcements, Sermon Titles, Motion Stingers |
| Sanctuary Lyrics (4–6 Line) | `http://127.0.0.1:3000/lyrics/sanctuary` | Optional independent sanctuary output |

## OBS WebSocket Setup

1. Open OBS Studio on Laptop 1.
2. Go to **Tools → WebSocket Server Settings**.
3. Check **Enable WebSocket server** (default port `4455`).
4. In New Life Broadcast Studio, go to **OBS Control**, enter Host `127.0.0.1`, Port `4455`, and your password, then click **Connect OBS**.

## Windows Firewall (Allow Laptop 2 on Private Church LAN Only)

Run in an **Administrator PowerShell** on Laptop 1 if Laptop 2 cannot reach port `3000`:

```powershell
New-NetFirewallRule -DisplayName "New Life Broadcast Studio (LAN)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private -Action Allow
```
