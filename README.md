# You & Me

**Cozy couple date picker & memory map PWA — zero-setup local date spots, 2-player voting, wax-sealed invites, and Polaroid memories, built to run at $0 forever.**

- **Live App:** [https://you-and-me.pages.dev](https://you-and-me.pages.dev)
- **Repository:** [https://github.com/Ryan000319/you-and-me](https://github.com/Ryan000319/you-and-me)

---

## Key Features

- **Zero-Setup Local Date Spots & 2-Player Voting:** Auto-detects your area (or searches any neighborhood) to deal real nearby date spots via OpenStreetMap Overpass/Photon — pick your favorite cards together via pass-and-play or shared 2-player voting links (`?play=`).
- **Realistic 3D, 2D & Satellite Hybrid Memory Map (MapLibre GL JS):** OpenFreeMap `liberty` vector cartography with real 3D extruded buildings (`pitch: 42`), smooth 2D top-down mode, and Esri World Imagery aerial Satellite mode with street/neighborhood labels overlaid.
- **Polaroid Memory Map:** Pin Polaroid photo memories directly onto your couple map with captions and timestamps — stored privately in-browser on your device (`localStorage`).
- **Wax-Sealed Keepsake Date Invites:** Turn any chosen spot into a URL-encoded keepsake invite (`?invite=`) with an embossed pastel wax seal, dynamic Open Graph link previews, 1-tap Directions (Google Maps, Apple Maps, Waze, Copy Coordinates), and RFC 5545 `.ics` calendar export.
- **Optional User-Owned AI ($0 Developer Cost):** Works completely offline/instant out of the box, or optionally connects directly to your own free Google Gemini API key (with live Google Search Grounding), 1-click OpenRouter OAuth PKCE, OpenAI, Anthropic Claude, or local Ollama. Keys stay strictly on-device.
- **Three Boutique Themes & Three Rounded Font Pairings:** Live-switch between *Blush Patisserie*, *Peach Milk & Honey*, and *Starlit Lavender* (velvety plum dark cartography) alongside offline-bundled `@fontsource` pairings (*Quicksand*, *Fredoka*, *M PLUS Rounded 1c*).

---

## $0-Forever Architecture

| Layer | Technology | Monthly Cost |
| --- | --- | --- |
| Static Hosting & Edge Functions | Cloudflare Pages Free (`dist/` + `functions/`) | $0 |
| Vector 3D Map & Satellite Tiles | MapLibre GL JS + OpenFreeMap `liberty` + Esri World Imagery | $0 |
| Geocoding & Nearby Date Spots | OpenStreetMap Photon + Nominatim + Overpass API | $0 |
| Optional AI Boost | Zero-setup local decks + User-Owned Gemini Free / OpenRouter PKCE / BYOK / Ollama | $0 |
| Date Invites & 2-Player Links | UTF-8 Base64URL `?invite=` / `?play=` links + `HTMLRewriter` OG middleware | $0 |
| Memories, Persistence & Fonts | Browser `localStorage` (optional `VITE_FIREBASE_*` room sync) + offline `@fontsource/*` bundles | $0 |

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
