# You & Me

**Cozy, romantic, AI-powered dining discovery PWA for couples and best friends — built to run at $0 forever.**

- **Live App:** [https://you-and-me-6yk.pages.dev](https://you-and-me-6yk.pages.dev)
- **Repository:** [https://github.com/Ryan000319/you-and-me](https://github.com/Ryan000319/you-and-me)

---

## Key Features

- **Realistic 3D, 2D & Satellite Hybrid Map (MapLibre GL JS):** OpenFreeMap `liberty` vector cartography with real 3D extruded buildings (`pitch: 42`), smooth 2D top-down mode, and Esri World Imagery aerial Satellite mode with street/neighborhood labels overlaid.
- **Morphing Dynamic Island & Auto-Location:** Floating top-center pill displays your current area, animates live AI scan progress (`Checking Xiaohongshu · 2/5`), and expands for 1-tap GPS auto-detect (`Locate Me`), city search, and tucked-away appearance controls.
- **Behind-the-Scenes AI Discovery Flow:** Transparent multi-app discovery trace showing parsed craving chips, animated scans across strictly enabled apps (Google Maps, Xiaohongshu, TikTok, Instagram, Facebook), consensus Match %, and clickable grounded web links.
- **User-Owned AI ($0 Developer Cost):** Works instantly out of the box in Smart Instant Mode, or connects directly to your own free Google Gemini API key (with live Google Search Grounding), 1-click OpenRouter OAuth PKCE, OpenAI, Anthropic Claude, or local Ollama. Keys stay strictly on-device.
- **Three Boutique Themes & Three Rounded Font Pairings:** Live-switch between *Blush Patisserie*, *Peach Milk & Honey*, and *Starlit Lavender* (velvety plum dark cartography) alongside offline-bundled `@fontsource` pairings (*Quicksand*, *Fredoka*, *M PLUS Rounded 1c*).
- **Collaborative Planning & Keepsake Date Invites:** 2-person **Craving Mixer**, **Surprise Us** spins, **Invite to Table** shared sessions, **Foodie Passport Stamps**, 1-tap **Directions** (Google Maps, Apple Maps, Waze, Copy Coordinates), and URL-encoded keepsake **Date Invites** with embossed wax seal, dynamic Open Graph previews, and RFC 5545 `.ics` calendar export.

---

## $0-Forever Architecture

| Layer | Technology | Monthly Cost |
| --- | --- | --- |
| Static Hosting & Edge Functions | Cloudflare Pages Free (`dist/` + `functions/`) | $0 |
| Vector 3D Map & Satellite Tiles | MapLibre GL JS + OpenFreeMap `liberty` + Esri World Imagery | $0 |
| Geocoding & Nearby Dining | OpenStreetMap Photon + Nominatim + Overpass API | $0 |
| AI Concierge | Smart Instant Mode + User-Owned Gemini Free / OpenRouter PKCE / BYOK / Ollama | $0 |
| Date Invites & OG Previews | UTF-8 Base64URL `?invite=` links + `HTMLRewriter` middleware | $0 |
| Local Persistence & Fonts | Browser `localStorage` + offline `@fontsource/*` bundles | $0 |

---

## Local Development, Testing & Deploy

```bash
# Install dependencies
npm install

# Start local Vite dev server
npm run dev

# Typecheck, run unit tests, and build ./dist
npm run typecheck
npm test
npm run build

# Preview with Cloudflare Pages Functions locally
npm run cf:dev

# Deploy directly to Cloudflare Pages ($0 Free Plan, no GitHub required)
npx wrangler login
npm run cf:deploy
```

---

## Install as an App (iOS & Desktop PWA)

- **iPhone / iPad (Safari):** Open [https://you-and-me.pages.dev](https://you-and-me.pages.dev) -> tap **Share** -> **Add to Home Screen** -> **Add**.
- **Chrome / Edge (Desktop):** Click the **Install You & Me** icon in the address bar.
- **macOS Safari:** Choose **File -> Add to Dock**.

---

## Future Native App Path

Because the entire experience compiles to a self-contained static bundle in `./dist`, packaging dedicated native apps requires zero rewrite:

- **iOS App Store (Capacitor):** Wrap `./dist` with `@capacitor/ios` and point `/api/*` calls to `https://you-and-me.pages.dev/api/*`.
- **macOS & Windows Desktop (Tauri v2):** Point `frontendDist` to `../dist` for native vibrancy and instant local storage.

---

## License

MIT License — see [LICENSE](./LICENSE).
