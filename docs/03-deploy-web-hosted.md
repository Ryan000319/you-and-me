# You & Me — $0-Forever Web-Hosted Deploy & Install Guide

You & Me runs on a **$0-forever, zero-credit-card** architecture: static React + MapLibre assets on **Cloudflare Pages (Free Plan)**, stateless edge helpers in `functions/`, free OpenStreetMap Photon/Overpass/OpenFreeMap/Esri map data, self-contained `?invite=` URLs, and **User-Owned AI** (Smart Instant Mode, free Google Gemini keys, or OpenRouter PKCE OAuth) stored strictly on each user's device.

---

## 1. Zero-GitHub $0 Cloudflare Pages Deploy

No GitHub repository connection or credit card is required. Everything builds locally into `./dist` and deploys straight to Cloudflare's global edge:

```bash
# 1. Install dependencies (first time only)
npm install

# 2. Typecheck & build production bundle into ./dist
npm run typecheck
npm run build

# 3. Authenticate with your free Cloudflare account (opens browser once)
npx wrangler login

# 4. Deploy ./dist + ./functions to Cloudflare Pages ($0 Free Plan)
npx wrangler pages deploy dist --project-name you-and-me
```

Wrangler prints your live HTTPS URL (for example `https://you-and-me.pages.dev`).

### What Runs Automatically on Cloudflare Pages
- `wrangler.jsonc`: Sets `"pages_build_output_dir": "./dist"` and `"compatibility_date": "2026-12-18"` with zero paid bindings.
- `functions/_middleware.ts`: Reads `?invite=<token>` on `/` and injects dynamic `og:title`, `og:description`, and `og:image` tags via `HTMLRewriter` for rich iMessage, WhatsApp, and Instagram DM link previews with zero database.
- `functions/api/resolve-link.ts`: Strict HTTPS-allowlisted link metadata resolver for pasted TikTok, Instagram, Xiaohongshu, Facebook, and Google Maps URLs (SSRF-protected, 4s timeout, zero logging).
- `functions/api/ai-proxy.ts`: Stateless, zero-logging CORS pass-through to Anthropic Messages API using only the caller's own `x-api-key` header.

---

## 2. Install on iPhone & Desktop (PWA)

Once your `https://*.pages.dev` URL is live:

### iPhone / iPad (Safari)
1. Open your live URL in **Safari**.
2. Tap the **Share** button (square with upward arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add** — You & Me launches full-screen with its watercolor teacup emblem (`/images/brand-emblem.png`), offline shell caching (`/sw.js`), and native iOS safe-area layout.

### Desktop Chrome / Edge / Safari
- **Chrome / Edge**: Click the **Install You & Me** icon in the right side of the address bar (or `Menu -> Cast, save, and share -> Install page as app`).
- **macOS Safari**: Click **File -> Add to Dock**.

---

## 3. Future Native App Path (Capacitor & Tauri)

Because You & Me keeps all UI, map rendering, AI orchestration, and invite links inside a pure client-side Vite bundle (`./dist`), you can package the exact same codebase later with zero rewrite:

- **Dedicated iOS App Store Build (Capacitor)**:
  1. `npm install @capacitor/core @capacitor/cli @capacitor/ios`
  2. `npx cap init "You & Me" "app.youandme.dining" --web-dir dist`
  3. `npm run build && npx cap add ios && npx cap open ios`
  4. Replace relative `/api/resolve-link` calls with your deployed Cloudflare Pages origin (`https://you-and-me.pages.dev/api/resolve-link`) when running inside the native WebView.
- **Dedicated macOS / Windows Desktop App (Tauri v2)**:
  1. Point Tauri's `frontendDist` directly at `../dist` and `devUrl` at `http://localhost:5173`.
  2. Bundle native window vibrancy and system-tray shortcuts while keeping local `localStorage` and BYOK AI keys private on-device.
