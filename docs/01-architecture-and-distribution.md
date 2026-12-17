# You & Me — Product & Technical Architecture Blueprint

> **Vision:** A cozy, cute, AI-powered dining-discovery workspace for couples and friends that turns scattered foodie hype across **Google Maps, TikTok, Instagram, Facebook, and Xiaohongshu (小红书)** into verified, interactive map pins—without requiring accounts, coding knowledge, or painful platform lock-in for your users.

---

## Product Surface & Cross-Platform Layout

**You & Me** is designed as a single responsive web-native codebase that adapts seamlessly across **Windows, macOS, iOS, and Android**, prioritizing an **iOS-first mobile experience** alongside a rich **3-pane desktop workspace**:

| Surface | Desktop / Tablet (`Windows`, `macOS`, `iPadOS`) | iOS-First Mobile (`iPhone`, `Android`) |
| :--- | :--- | :--- |
| **Navigation & History** | **Left Pane:** Chat History threads, "New Date Chat", Saved Spots counter, and a quick **Craving Mixer (2 People)** toggle. | **Slide-Over Drawer:** Triggered from a floating top-left pill; keeps full-screen map uncluttered. |
| **Map & Place Cards** | **Center Pane:** Interactive map with cute custom food pins, couple midpoint marker, and an expandable rich **Place Detail Card** (photos, stars, price, social badges, specialties). | **Full-Bleed Pastel Map:** Edge-to-edge interactive map with floating place preview card on pin tap. |
| **AI Assistant** | **Right Pane:** Conversational **AI Chatbox** with model switcher pill (Gemini / ChatGPT / Claude), craving prompt chips, and inline mini place cards. | **Swipeable Bottom Sheet:** Snaps between peek (prompt bar), half-height (chat + cards), and expanded view. |
| **Configuration** | **Top-Bar Settings Modal:** Connected Social Apps toggles, AI Provider setup, and Dietary/Budget Guards. | **Floating Settings Pill:** Opens the same responsive Settings sheet on mobile. |

---

## 1. Hosting & Zero-Account Distribution

### Clarifying the Question: Developer Hosting vs. End-User Distribution

First, let's separate two completely different things that often get mixed up:

1. **Where the developer stores source code & deploys the app** (e.g., GitHub, GitLab, Codeberg, or direct CLI upload).
2. **How couples and friends open and use the app** (their iPhone, Android, Mac, or Windows PC).

> **Key Takeaway:** **End users NEVER need a GitHub account.** Whether the code lives on GitHub, GitLab, or only on your own laptop, your friends and partner simply open a clean link like `https://youandme.app` (or install from the App Store later)—no GitHub login, no developer tools, no terminal.

### Developer Alternatives If *You* Also Want Zero GitHub Account

If you (the creator) prefer not to create or rely on a GitHub account at all, you have clean, modern alternatives:

| Option | How It Works | Pros | Tradeoffs |
| :--- | :--- | :--- | :--- |
| **Direct CLI Deploy (No Git Host Required)** | Keep code locally on your PC/Mac and run `npx wrangler pages deploy`, `npx vercel --prod`, or `firebase deploy` straight from your folder. | **Zero Git hosting account needed** (not even GitHub/GitLab). Instant live HTTPS URL in ~15 seconds. | No automatic cloud backup of commit history unless you back up your local folder. |
| **Codeberg** | Non-profit, community-run Git forge (Gitea-based) in Germany. | Privacy-friendly, open-source ethos, free private/public repos, no Big Tech lock-in. | Fewer native one-click deploy integrations than GitHub (pairs well with direct CLI deploy). |
| **GitLab** | Full Git hosting + built-in CI/CD pipelines. | Free private repos, native integration with Cloudflare Pages and Vercel. | Slightly heavier UI than Codeberg. |
| **Cloudflare Pages / Vercel / Firebase Hosting** | Global static + edge-function hosting tiers (all offer generous free tiers). | Global CDN speed, free HTTPS, instant preview links, and built-in edge functions for AI/Places API proxies. | Requires a hosting dashboard account (email login) to publish URLs. |

---

### Comparing iOS-First & Cross-Platform Distribution Paths

Because Apple restricts how apps reach iPhones, choosing the right distribution path is critical for an **iOS-first launch** that still works on **Windows, macOS, and Android**:

| Distribution Path | Apple Fee | Account Needed by Users? | Cross-Platform Reach | Update Speed | Key Capabilities & Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Installable PWA ("Add to Home Screen")** via Cloudflare Pages / Vercel | **$0/yr** | **None.** Open URL in Safari → Share → *Add to Home Screen*. | **iOS, Android, Windows, macOS** (Chrome/Edge installable desktop app) from **1 build**. | **Instant.** Deploy once; everyone gets the update on next open. | App icon on iPhone Home Screen, full-screen standalone window, offline shell cache, geolocation. **Limits:** No native iOS Share Sheet target (users paste links instead), Safari clears unused PWA storage after ~7 days without use unless opened/pinned, push notifications require iOS 16.4+ Home Screen install. |
| **2. Apple TestFlight** | **$99/yr** (Apple Developer Program) | Needs free TestFlight app + invite link (up to 10,000 external testers). | iOS / iPadOS / macOS (Apple Silicon) only. | ~24–48 hr Apple Beta Review on major builds; instant OTA JS updates if using Capacitor/Expo EAS. | Feels like a real native app, supports iOS Share Sheet & native push notifications. **Limits:** Builds expire every 90 days; requires $99/yr developer enrollment. |
| **3. Native App Store Wrapper (Capacitor or Expo / React Native)** | **$99/yr** (+ $25 one-time Google Play if publishing Android) | Standard App Store / Play Store download. | **iOS + Android** native stores; same web UI (with Capacitor) powers Windows/macOS PWA or desktop wrapper. | Full App Store review (1–3 days) for native shell; instant web/OTA updates for UI logic. | **Unlocks the killer feature for You & Me:** a true **iOS Share Sheet Extension** (tap *Share → You & Me* inside TikTok, IG, or Xiaohongshu!), reliable local storage, haptics, and App Store discoverability. |
| **4. AltStore / SideStore (Sideloading)** | **$0** (Free Apple ID) | **High friction.** Users must install AltServer/SideStore, trust developer certs, and re-sign. | iOS only. | Manual re-signing. | **Limits:** Free Apple IDs limit users to **3 sideloaded apps** and expire **every 7 days**. Great for solo hobbyists, **not recommended** for sharing with a partner or non-technical friends. |

---

### Recommended Distribution Roadmap

1. **Phase 1 — Installable PWA First ($0 Cost, Zero Friction, All 4 OSes):**
   - Host the web app on **Cloudflare Pages** (deployed directly via CLI or GitLab/Codeberg—zero GitHub needed).
   - Ship a complete `manifest.webmanifest` + Service Worker + Apple touch icons (`apple-mobile-web-app-capable`) so iPhone users tap **Share → Add to Home Screen** and Windows/macOS users can install it as a sleek standalone desktop window via Edge/Chrome.
   - Couples and friends start using **You & Me** immediately via a short link with **$0 Apple fee** and instant bugfixes.
2. **Phase 2 — Capacitor Native Wrapper for iOS App Store + Share Sheet:**
   - Because the Phase 1 PWA is already built with standard web tech (React/TypeScript), wrapping it with **Capacitor** (rather than rewriting from scratch) generates an Xcode project for **TestFlight** and the **Apple App Store**.
   - Add one small native Swift **Share Extension** (`NSExtension`) so tapping *Share* inside TikTok, Instagram, Facebook, or Xiaohongshu drops the link straight into **You & Me** and pins the restaurant on the couple's map.

---

## 2. AI Provider Integration (Gemini, ChatGPT, Claude & More)

### Honest Reality Check: Consumer Subscriptions vs. API Access

Many users ask: *"Can I just sign in with my $20/month ChatGPT Plus, Claude Pro, or Gemini Advanced account so the app uses my existing subscription?"*

**The honest technical answer is no—not reliably or safely:**
- Consumer plans (ChatGPT Plus, Claude Pro, Google AI Pro/Ultra web UI) **do not issue OAuth tokens** for third-party apps to spend your monthly chat subscription.
- Any app claiming to "log into your ChatGPT/Claude web account" has to automate a headless browser or scrape session cookies, which **violates provider Terms of Service**, breaks whenever login captchas change, and risks getting the user's personal account banned.

### Recommended Multi-Provider Architecture

To make connecting AI effortless *and* affordable for every type of user, support **three clean connection tiers** inside **Settings → AI Providers**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     You & Me AI Adapter Interface                       │
│  chatWithMapTools(messages, constraints, activeSocialApps) -> Stream    │
└───────────────┬──────────────────────────┬──────────────────┬───────────┘
                │                          │                  │
     ┌──────────▼──────────┐    ┌──────────▼──────────┐  ┌────▼─────────────┐
     │  Tier 1: OpenRouter │    │ Tier 2: BYOK Keys   │  │ Tier 3: Local AI │
     │    OAuth 2.0 PKCE   │    │ Gemini / OpenAI /   │  │  Ollama (Desktop)│
     │  (1-Click Sign-In)  │    │ Anthropic API Keys  │  │ localhost:11434  │
     └─────────────────────┘    └─────────────────────┘  └──────────────────┘
```

1. **Tier 1 — OpenRouter OAuth PKCE (Best 1-Click UX):**
   - OpenRouter officially supports **OAuth 2.0 PKCE** directly from browser/mobile apps with no backend secret needed.
   - Users click **"Connect with OpenRouter"**, authorize in one popup, and immediately unlock **Gemini, GPT-4o, and Claude** from one place without ever copying an API key.
2. **Tier 2 — Bring Your Own Key (BYOK) for Direct Providers:**
   - **Google Gemini API (Recommended Default):** Google AI Studio offers a **generous Free Tier** (no credit card needed to start) *and* built-in **Google Search Grounding**, making it uniquely cost-effective for restaurant discovery.
   - **OpenAI API (ChatGPT models)** & **Anthropic API (Claude models):** Standard pay-as-you-go API keys (a typical date-night planning session costs ~$0.005–$0.02).
   - **Security model:** Keys are stored **only on the user's device** (iOS Keychain / WebCrypto-encrypted IndexedDB). Requests go either directly to the provider (Gemini/OpenRouter support browser CORS) or through a **stateless, zero-logging edge proxy** (Cloudflare Worker) that forwards `Authorization` headers only for providers that restrict browser CORS (like Anthropic).
3. **Tier 3 — Optional Local Ollama (Windows / macOS Desktop):**
   - Privacy-focused desktop users can point the app to `http://localhost:11434` to run local tool-calling models (e.g., Qwen 2.5 / Llama 3.3) with zero cloud AI cost.

---

### Structured JSON Tool-Calling Contract (Chat + Live Map Sync)

Every AI turn must update **both** the conversational **Right AI Chatbox** *and* the **Center Interactive Map** simultaneously. Instead of asking the LLM to output messy text and trying to regex-parse restaurant names, we enforce a strict **Tool Calling (`update_map_pins`)** contract alongside the assistant's natural-language reply.

#### 1. Tool Definition Sent to the LLM (`Gemini / OpenAI / Claude / OpenRouter`)

```json
{
  "name": "update_map_pins",
  "description": "Renders or updates verified dining recommendations on the center map alongside your conversational reply.",
  "parameters": {
    "type": "object",
    "required": ["query_summary", "map_mode", "places"],
    "properties": {
      "query_summary": {
        "type": "string",
        "description": "Short 3-6 word summary for the thread/map banner, e.g. 'Cozy Matcha & Ramen Date'"
      },
      "map_mode": {
        "type": "string",
        "enum": ["replace_pins", "append_pins", "focus_single"],
        "description": "Whether to refresh all map pins, add to current pins, or zoom to one spot."
      },
      "midpoint": {
        "type": "object",
        "description": "Optional geographic midpoint when Craving Mixer (2 People) is active.",
        "properties": {
          "lat": { "type": "number" },
          "lng": { "type": "number" },
          "label": { "type": "string" }
        }
      },
      "places": {
        "type": "array",
        "minItems": 1,
        "maxItems": 8,
        "items": {
          "type": "object",
          "required": [
            "id",
            "name",
            "coordinates",
            "rating",
            "price_tier",
            "specialties",
            "social_sources",
            "cross_reference_confidence"
          ],
          "properties": {
            "id": { "type": "string", "description": "Canonical Google Place ID or temporary slug" },
            "name": { "type": "string" },
            "cuisine": { "type": "string" },
            "coordinates": {
              "type": "object",
              "required": ["lat", "lng"],
              "properties": {
                "lat": { "type": "number" },
                "lng": { "type": "number" }
              }
            },
            "address": { "type": "string" },
            "open_now": { "type": "boolean" },
            "photos": {
              "type": "array",
              "items": { "type": "string", "format": "uri" }
            },
            "rating": { "type": "number", "minimum": 0, "maximum": 5 },
            "review_count": { "type": "integer" },
            "price_tier": { "type": "string", "enum": ["$", "$$", "$$$", "$$$$"] },
            "specialties": {
              "type": "array",
              "items": { "type": "string" },
              "description": "Top 2-4 must-order dishes or drinks"
            },
            "vibe_tags": {
              "type": "array",
              "items": { "type": "string" }
            },
            "couple_fit_note": {
              "type": "string",
              "description": "1-sentence explanation of why this matches both people's cravings"
            },
            "social_sources": {
              "type": "array",
              "items": {
                "type": "object",
                "required": ["platform", "highlight", "url"],
                "properties": {
                  "platform": {
                    "type": "string",
                    "enum": ["google_maps", "tiktok", "instagram", "facebook", "xiaohongshu"]
                  },
                  "highlight": {
                    "type": "string",
                    "description": "Concise social proof snippet, e.g. 'Trending on XHS • 1.4k saves'"
                  },
                  "engagement_metric": { "type": "string" },
                  "url": { "type": "string", "format": "uri" }
                }
              }
            },
            "cross_reference_confidence": {
              "type": "object",
              "required": ["score", "matched_platforms", "reason"],
              "properties": {
                "score": {
                  "type": "number",
                  "minimum": 0,
                  "maximum": 1,
                  "description": "0.0-1.0 score combining Google Maps verification + multi-platform social agreement"
                },
                "matched_platforms": { "type": "integer", "minimum": 1, "maximum": 5 },
                "reason": { "type": "string" }
              }
            }
          }
        }
      }
    }
  }
}
```

#### 2. Example Runtime Payload Returned by the AI

```json
{
  "chat_markdown": "Found 3 cozy spots near your midpoint! My top pick is **Matcha Kissa Nori** — both Google Maps (4.8★) and Xiaohongshu rave about their ceremonial hojicha latte and warm strawberry mochi, plus they have quiet window booths.",
  "tool_call": {
    "name": "update_map_pins",
    "arguments": {
      "query_summary": "Cute Xiaohongshu Matcha Cafe",
      "map_mode": "replace_pins",
      "places": [
        {
          "id": "ChIJN1t_tDeuEmsRUsoyG83frY4",
          "name": "Matcha Kissa Nori",
          "cuisine": "Japanese Cafe & Desserts",
          "coordinates": { "lat": 37.7648, "lng": -122.4219 },
          "address": "418 Valencia St",
          "open_now": true,
          "photos": ["https://places.googleapis.com/v1/places/.../media"],
          "rating": 4.8,
          "review_count": 642,
          "price_tier": "$$",
          "specialties": ["Uji Matcha Tiramisu", "Hojicha Cloud Latte", "Warm Strawberry Daifuku"],
          "vibe_tags": ["Cozy Booths", "Photo-Friendly", "Quiet Chat"],
          "couple_fit_note": "Hits your matcha craving while offering savory tamago sando for your partner.",
          "social_sources": [
            {
              "platform": "google_maps",
              "highlight": "4.8★ (642 reviews) • 'Best ceremonial matcha in town'",
              "engagement_metric": "642 reviews",
              "url": "https://maps.google.com/?cid=123456789"
            },
            {
              "platform": "xiaohongshu",
              "highlight": "1.2k saves • 'Hidden Kyoto-vibe cafe, go before 3pm for tiramisu'",
              "engagement_metric": "1.2k saves",
              "url": "https://www.xiaohongshu.com/explore/example123"
            },
            {
              "platform": "tiktok",
              "highlight": "84k views • Viral cheese-foam matcha pour",
              "engagement_metric": "84k views",
              "url": "https://www.tiktok.com/@foodie/video/example456"
            }
          ],
          "cross_reference_confidence": {
            "score": 0.94,
            "matched_platforms": 3,
            "reason": "Verified open on Google Places + independent dish consensus across XHS and TikTok."
          }
        }
      ]
    }
  }
}
```

#### 3. How the Client Updates UI Immediately
1. The AI responds with the `update_map_pins` tool call (plus conversational text).
2. The client **hydrates and verifies** coordinates/photos/hours against Layer 1 (Google Places cache) so no pin is ever placed in the wrong neighborhood.
3. The **Center Map** drops & bounces the new pins, centers around the bounding box (or midpoint), and auto-opens the top pick's rich **Place Detail Card**.
4. The **Right AI Chatbox** renders the warm conversational message + clickable mini place pills that focus/pan the map on tap.

---

## 3. Cross-Referencing Social Media (Google Maps, TikTok, IG, FB, Xiaohongshu)

### API & Scraping Realities (No Sugarcoating)

Building a cross-platform food finder requires designing around **strict platform realities**:

- **Google Maps (Places API New):** Official, reliable, structured. Gives exact lat/lng, opening hours, price level, photos, and ratings. Google Cloud provides a recurring monthly credit/free usage tier, though cached data must follow Google Maps Platform Terms of Service (avoid permanent redistribution of raw Google place databases).
- **TikTok:** No public local-restaurant search API. Official Research API is gated to academic institutions.
- **Instagram & Facebook (Meta Graph API):** Only lets you read your *own* business/creator accounts or narrow hashtag queries—not general public food discovery across city neighborhoods.
- **Xiaohongshu (小红书 / RED):** **No public search API** and aggressive anti-bot fingerprinting/login walls against automated scrapers.

> **Architectural Rule:** Never build a product whose core loop depends on fragile headless-browser scraping or asking users to hand over their TikTok/Instagram/Xiaohongshu passwords.

### The Practical 3-Layer Data Pipeline

Instead, combine three complementary layers that are resilient, legal, fast, and surprisingly accurate:

```
User Query ("Cute matcha cafe near downtown")  OR  Pasted TikTok / IG / XHS / FB Link
                        │                                      │
                        ▼                                      ▼
        ┌───────────────────────────────┐      ┌──────────────────────────────┐
        │  Layer 2: AI Search Grounding │      │ Layer 3: Link / Share-Sheet  │
        │  Web-Index Social Aggregation │      │ oEmbed + OpenGraph + OCR/NLP │
        │  (TikTok/IG/FB/XHS citations) │      │ (Extracts spot from any URL) │
        └───────────────┬───────────────┘      └──────────────┬───────────────┘
                        │                                     │
                        └──────────────┬──────────────────────┘
                                       ▼
                     ┌───────────────────────────────────┐
                     │ Layer 1: Google Places API (New)  │
                     │ • Canonical Place ID & lat/lng    │
                     │ • Live open/closed hours & price  │
                     │ • Official photos & star rating   │
                     └─────────────────┬─────────────────┘
                                       ▼
                     ┌───────────────────────────────────┐
                     │ Cross-Reference Confidence Scorer │
                     │ • Deduplicates names (EN + 中文)   │
                     │ • Weights active Connected Apps   │
                     │ • Emits verified Map Pin JSON     │
                     └───────────────────────────────────┘
```

#### Layer 1 — Google Places API (Ground Truth Anchor)
- Every candidate restaurant discovered by AI or pasted by a user is resolved via `places:searchText` / `places:get` to get the **canonical `place_id`**, exact coordinates, live opening hours (`currentOpeningHours`), price tier, and official photos.
- **Why it matters:** Social media posts never tell you if a viral café permanently closed last month or moved across town. Layer 1 eliminates hallucinated pins and dead-end dates.

#### Layer 2 — AI Search Grounding & Web-Index Aggregation
- Instead of scraping apps directly, use **Search-Grounded AI** (Gemini's built-in Google Search Grounding, or search APIs like Serper / Tavily / Exa) to query publicly indexed pages across `tiktok.com`, `instagram.com`, `facebook.com`, and `xiaohongshu.com`, alongside food blogs and Reddit local threads.
- **Bilingual Cross-Referencing Tip:** For Xiaohongshu, the query generator automatically includes **bilingual search terms** (e.g., `"Matcha Kissa" OR "抹茶" San Francisco site:xiaohongshu.com`) so Chinese-language XHS reviews match the same English Google Place ID!
- **Cross-Reference Confidence Score (`0.0 – 1.0`):**
  - `0.40` base for verified open Google Place (`>= 4.0★`).
  - `+0.15` per independent corroborating social platform (up to 4 social sources) mentioning the spot positively within the last 18 months.
  - Penalty (`-0.25`) if social posts warn of extreme queues or mixed quality vs. sponsored hype ("#ad / 广").

#### Layer 3 — User Share-Sheet / Paste-Link Ingestion
- Often the best discoveries come from a video your partner just texted you!
- **Flow:** User pastes any **TikTok, Instagram Reel, Facebook post, or Xiaohongshu note URL** into the chatbox (or uses the iOS Share Sheet in Phase 2):
  1. Edge worker fetches public **oEmbed / OpenGraph metadata** (page title, description, thumbnail, creator handle)—no login needed.
  2. Lightweight LLM extracts `{ restaurant_name, city_hint, mentioned_dishes, vibe }`.
  3. Layer 1 resolves it to a real Google Place pin and drops it onto the couple's map with the original video/post attached as a clickable badge!

---

### Connected Apps Settings Schema

Because users shouldn't have to hand over risky social passwords, **Connected Apps** in Settings acts as a smart **Discovery & Ingestion Profile**: configuring which sources to cross-reference, weighting preferences, bilingual matching, and optional public handle/bookmark imports.

```typescript
export type SocialPlatformId =
  | 'google_maps'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'xiaohongshu';

export interface SocialPlatformConfig {
  id: SocialPlatformId;
  enabled: boolean;               // Controls search grounding + badge visibility
  priorityWeight: 1 | 2 | 3;      // 1 = normal, 2 = preferred, 3 = must-include
  connectionMode: 'web_index_only' | 'link_import' | 'oauth_export';
  bilingualMatching: boolean;     // e.g. true for Xiaohongshu (EN + 中文 queries)
  savedListsImport?: {
    lastSyncedAt?: string;
    importedCount: number;        // e.g. imported Google Takeout saved places CSV/JSON
  };
  antiHypeFilter: boolean;        // Down-ranks suspected sponsored/promo posts
}

export interface ConnectedAppsSettings {
  platforms: Record<SocialPlatformId, SocialPlatformConfig>;
  autoExtractPastedLinks: boolean;
  showConfidenceBreakdown: boolean;
}
```

---

## 4. Feature Brainstorming & Gap-Filling for Couples & Friends

The 3-pane map + chat workspace becomes truly magical—and distinct from plain Google Maps or ChatGPT—when built specifically around **shared decision-making**:

1. **Craving Mixer (Dual-Person Compromise Engine)**
   - **Problem:** *"I want spicy Thai noodles, you want aesthetic pastries—and we don't want to drive 40 minutes."*
   - **Solution:** A cute 2-slot **"You + Me"** header mode. Enter Person A's location/craving + Person B's location/craving. The AI computes their **geographic midpoint** (marked with a cute heart/boba pin on the map) and surfaces either **fusion/dual-menu spots** OR **"Dinner + 5-min Walk Dessert"** combos!
2. **Together Poll / Match Mode (Zero-Account Shareable Room)**
   - **Problem:** Sending 8 Google Maps links in iMessage leads to *"idk whatever you want."*
   - **Solution:** Tap **"Share Poll"** on any shortlist of 3–6 map pins to generate a cute, ephemeral room link (e.g., `youandme.app/poll/mochi-92`). Both people swipe **❤️ Yes / 👎 Skip** on the rich photo + social badge cards in real time. When both swipe ❤️ on the same spot, confetti pops and locks in the date!
3. **Mood & Vibe Filters (Beyond Cuisine)**
   - Couples rarely search *"Italian 4.5 stars"*—they search feelings:
     - `🌧️ Cozy Rainy Day` (warm broth, cushioned booths)
     - `📸 Aesthetic Photo Spot` (high IG/XHS visual score)
     - `🗣️ Quiet Enough to Yap` (low noise level, not a club-loud bar)
     - `🌙 Late-Night Cravings` (verified open past 10 PM via Layer 1)
     - `⚡ No 2-Hour Line` (flags viral spots that require reservations)
4. **Dietary & Budget Guards (Always-On Safety Net)**
   - Saved once in Settings (e.g., *Vegetarian-friendly options required*, *No peanuts*, *Halal*, *Max $$ / $30 per person*). Automatically injected as hard constraints into every AI prompt and visually flagged if a viral TikTok spot fails a guard.
5. **Foodie Memory Scrapbook (Date-Night Timeline)**
   - Saved pins don't just sit in a boring list. After eating, tap **"We Went! ✨"** to turn a pin into a cute **polaroid memory card** with what you both ordered, a shared 1–5 heart rating, and a quick photo/note—building a private map of *"Places We've Loved Together."*
6. **Practical Gap-Fillers That Prevent Date-Night Disasters**
   - **Bilingual Dish Decoder:** When a Xiaohongshu badge recommends a dish like *黑松露滑蛋饭* or *杨枝甘露*, show the English menu translation + pronunciation tip right on the card.
   - **Wait-Time & Reservation Reality Check:** Cross-checks whether a TikTok-viral spot actually needs Resy/OpenTable weeks ahead vs. walk-in friendly.
   - **Transit / Parking Midpoint Hint:** Shows *"12 min walk from transit"* or *"street parking tough — try nearby garage"* directly inside the Place Card.

---

## 5. Recommended Tech Stack & MVP Roadmap

### Recommended Cross-Platform Tech Stack

| Layer | Choice | Why It Fits **You & Me** |
| :--- | :--- | :--- |
| **Frontend & PWA** | **React + TypeScript + Vite** (or Next.js static/edge) + **Tailwind CSS** | Fast, lightweight, compiles cleanly to a zero-install PWA and wraps cleanly into iOS/Android via Capacitor. |
| **Interactive Map** | **MapLibre GL JS** (with custom pastel vector styles) + Google Places API data | Full visual control for cute pastel themes (*Milk Tea Lo-Fi*, *Bubble Pop Pastel*, *Sakura Dusk*) without rigid map chrome. |
| **Backend / Edge Proxy** | **Cloudflare Workers + Cloudflare Pages** (or Vercel Edge) | Serverless, zero cold-start proxy for Google Places, Search Grounding, link metadata extraction, and CORS-restricted AI providers. |
| **Real-Time Poll Sync** | **Cloudflare Durable Objects** or **Supabase Realtime** | Sub-100ms sync for **Together Poll** rooms and shared scrapbooks without complex server ops. |
| **Local Persistence** | **IndexedDB** (Web) / **Capacitor Preferences + SQLite** (iOS) | Stores chat history, saved spots, dietary guards, and encrypted BYOK keys locally—users don't even need an account to start! |
| **Native iOS Wrapper** | **Capacitor** (Phase 2) | Reuses 100% of the React UI while unlocking TestFlight, App Store, and a native **iOS Share Sheet Extension**. |

---

### Phased MVP Roadmap

| Phase | Milestone | Key Deliverables | Success Criteria |
| :--- | :--- | :--- | :--- |
| **Phase 0** *(Current)* | **Clickable Concept & Visuals** | 3-pane desktop UI + iOS mobile frame prototype, 3 cute themes, interactive mock map pins & chat simulation. | Validates layout ergonomics, cuteness, and core user loop before writing backend code. |
| **Phase 1** *(Weeks 1–3)* | **Live PWA MVP (Zero Accounts, $0 Apple Fee)** | Cloudflare Pages deployment; Gemini Free Tier + OpenRouter PKCE + BYOK settings; Google Places Layer 1 + Search Grounding Layer 2 + Paste-Link Layer 3; `update_map_pins` live map sync. | Partner/friends can open a URL on iPhone (*Add to Home Screen*) or Windows/Mac and plan a real date night using verified pins. |
| **Phase 2** *(Weeks 4–6)* | **Couples Social & Delight Layer** | **Craving Mixer** (2-person midpoint), **Together Poll** shareable swipe rooms, **Dietary & Budget Guards**, **Mood Filters**, and **Foodie Memory Scrapbook**. | Two people resolve *"where should we eat?"* in under 3 minutes via a shared poll link. |
| **Phase 3** *(Weeks 7–10)* | **iOS TestFlight & App Store Launch** | Capacitor iOS build, native **iOS Share Sheet Extension** (share directly from TikTok/IG/XHS/Maps), TestFlight beta, App Store + Google Play submission. | One-tap sharing from any social app on iPhone straight onto your shared **You & Me** map. |


---

## 6. Shared Co-Planning Chat Rooms & Editorial Date Invites

To turn **You & Me** from a solo AI search tool into a true **two-person experience**, the architecture adds two lightweight, zero-account social primitives: **Shared Co-Planning Chat Rooms ("Invite to Table")** and **Editorial Date Invites**.

### 6.1 Shared Co-Planning Chat Rooms ("Invite to Table")

#### Zero-Sign-Up Room Links & Entry Flow
1. **Host creates a table:** From any chat thread, tapping **Invite** generates a cryptographically random, human-friendly room URL (`https://youandme.app/table/nakameguro-8k2m`) and a short 6-character join code (`YNM-482`).
2. **Guest joins with zero account friction:** Opening the link loads the app immediately in the browser/PWA. The guest enters only a first name (e.g., *"Maya"*) stored locally alongside a silent **anonymous session token** (no email, password, or OAuth wall).
3. **Real-time presence:** Both participants appear in the Concierge header via a subtle dual-monogram presence indicator (e.g., `Y + M · Maya is viewing`), backed by lightweight heartbeat timestamps (`lastSeenAt`).

#### 3-Way Conversation Model (`Host` + `Guest` + `AI Concierge`)
Unlike standard 1-on-1 AI chats, the shared room treats the AI Concierge as a **neutral third participant at the table**:

- **Structured Message Envelope:** Every message in the room carries `senderRole: 'host' | 'guest' | 'assistant'`, `senderName`, `timestamp`, and optional `attachedPlaceIds[]`.
- **Context-Aware AI Prompting:** When the AI is invoked, the room history is serialized with explicit speaker attribution so the model reconciles *both* people's preferences naturally:
  ```text
  [Host - You]: Looking for somewhere cozy near Nakameguro under $30.
  [Guest - Maya]: Could we do somewhere cozy near the canal with matcha after?
  ```
- **Synchronized Map State:** The room document holds `activePlaceId`, `pinnedPlaceIds[]`, and per-spot quick votes (`votes: Record<placeId, Array<participantId>>`). Selecting a pin or shortlisting a spot updates the Center Interactive Map (and iOS bottom sheet) across both devices in real time.

#### Host-Controlled AI Credit Sharing
Because the **Host** brings their own AI provider (Gemini Free Tier, OpenRouter PKCE, or BYOK key), the room prevents surprise quota drain via an explicit **`allowGuestAiPrompts`** permission:

- **Enabled (`true`):** The guest can send prompts directly to the AI Concierge. Rather than exposing the host's raw API key to the guest's browser, guest-triggered AI calls route through the host's active browser tab (WebRTC/Firestore relay) or a short-lived, room-scoped edge token with a **configurable session cap** (e.g., max 10 AI turns per room).
- **Disabled (`false`, Default Safe Mode):** The guest can freely read recommendations, tap pins, vote, and chat directly with the host, while the host triggers AI searches with one tap when ready.

#### $0 Credit-Card-Free Real-Time Stack Comparison

| Stack Option | Monthly Cost | Credit Card Required? | Real-Time Mechanism | Ephemeral Room Cleanup | Best Fit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cloudflare Pages Free + Firebase Firestore Spark Free** *(Recommended Day 1)* | **$0/mo** | **No** | Firestore `onSnapshot()` WebSocket/long-poll listeners + Firebase Anonymous Auth (`uid` in Security Rules). | Firestore **TTL policy** on `expiresAt` (auto-deletes rooms after 14 days). | **MVP & Early Launch.** Zero billing setup, generous free Spark quotas (50k reads / 20k writes / 1 GiB storage per day), instant client sync. |
| **Cloudflare Workers + Durable Objects** | **$5/mo** *(Workers Paid)* | **Yes** | Native stateful WebSockets + per-room SQLite inside a single edge Durable Object. | `ctx.storage.deleteAll()` alarm after inactivity. | **Post-Traction Scale.** Ultra-low latency & single-vendor simplicity once you exceed free Spark limits or want server-side AI key relay. |

> **Security Note on Firestore Spark Free:** Because Firestore runs directly from the browser, Security Rules validate that `request.auth != null` (satisfied silently by Anonymous Auth), `roomId` matches an un-expired room, and only the `hostUid` can mutate `allowGuestAiPrompts` or delete the room.

---

### 6.2 Editorial Date Invites & RSVP Flow

Once a couple picks a restaurant from the map, **You & Me** turns that verified Place Card into a calm, letterpress-inspired invitation—without forcing the recipient to install the app first.

#### Standalone Invite Architecture (`youandme.app/invite/<id>`)
```text
Host taps "Date Invite" on Place Card
  ├── 1. Composes Date, Time, Plan Tag, Personal Note (live stationery preview)
  ├── 2. Saves immutable Invite Snapshot (venue, lat/lng, photo, note) -> Firestore
  ├── 3. Shares https://youandme.app/invite/<id> via iMessage / WhatsApp / IG DM
  │       │
  │       ▼ (Link Crawler fetches URL)
  │   Cloudflare Pages Function (/invite/[id].ts)
  │   └── Returns Server-Side Open Graph HTML (<meta og:title, og:image, og:description>)
  │       │
  │       ▼ (Human taps rich preview card)
  └── 4. Interactive Invite Card + 1-Tap RSVP + Maps Deep-Links + Client-Side .ics
```

1. **Open Graph Rich Link Previews (iMessage / WhatsApp / Instagram DM):**
   - Messaging apps do **not** run client-side JavaScript when rendering link previews.
   - A lightweight **Cloudflare Pages Function** at `/functions/invite/[id].ts` intercepts requests to `/invite/<id>`, reads the public invite metadata, and injects server-side `<meta property="og:title">`, `<meta property="og:description">`, and `<meta property="og:image">` tags (e.g., *"Table for Two at Matcha Kissa Nori — Friday, 7:30 PM"* with the restaurant's framed photo) before booting the interactive SPA.
2. **One-Tap RSVP Syncing Back to Chat & Scrapbook:**
   - The recipient taps **`Count me in`** or **`Suggest another time`** (with an optional quick time note)—no sign-up needed.
   - Updating the invite's `rsvpStatus` triggers two immediate side effects:
     1. Appends a quiet confirmation card into the shared **Co-Planning Chat** (`"Maya accepted · Table for Two at Matcha Kissa Nori"`).
     2. Promotes the restaurant into the couple's **Foodie Memory Scrapbook** as an *Upcoming Date* card, ready to flip into a post-dinner memory later.
3. **Native Map Deep-Links (Apple Maps & Google Maps):**
   - Invite cards render platform-smart direction links using verified Layer 1 coordinates (`lat`, `lng`) and `place_id`:
     - **iOS / macOS:** `https://maps.apple.com/?q=<Venue+Name>&ll=<lat>,<lng>` (opens Apple Maps natively).
     - **Android / Desktop / Fallback:** `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>&query_place_id=<place_id>`.
4. **Client-Side `.ics` Calendar File Generation (Apple Calendar & Google Calendar):**
   - Tapping **`Add to Calendar (.ics)`** builds an **RFC 5545** `VCALENDAR` payload purely in browser memory—zero server round-trip required:
     - Includes `SUMMARY` (`Dinner at <Venue>`), `DTSTART` / `DTEND` (UTC or `TZID`), `LOCATION` (full street address), `GEO:<lat>;<lng>`, and `DESCRIPTION` (personal note + invite URL).
     - Triggering a `text/calendar;charset=utf-8` `Blob` download opens **Apple Calendar** natively on iOS/macOS and imports cleanly into Outlook/Android, alongside an optional one-tap `https://calendar.google.com/calendar/render?action=TEMPLATE...` URL for web Google Calendar users.


---

## 7. Locked-In Phase 1 `$0`-Forever Zero-Credit-Card Stack

To ship **You & Me** immediately as an installable **iOS-first PWA** with **zero monthly bills, zero credit cards, and zero user sign-up walls**, Phase 1 locks in the following production stack:

| Capability | Locked-In `$0` Choice | Why Zero Credit Card & Zero Lock-In |
| :--- | :--- | :--- |
| **Hosting & iOS PWA Delivery** | **Cloudflare Pages Free** (`wrangler.jsonc`, `./dist`) | Free unlimited static bandwidth + HTTPS + Service Worker offline shell (`public/sw.js` & `public/manifest.webmanifest`). Deployable straight from CLI—no GitHub account needed. |
| **Interactive Vector Map** | **MapLibre GL JS + OpenFreeMap Positron** (`tiles.openfreemap.org`) | 100% free OpenStreetMap vector tiles with **no API key and no billing account**, dynamically tinted for *Blush Patisserie*, *Peach Milk & Honey*, and *Starlit Lavender* (with automatic offline pastel SVG fallback). |
| **Geocoding & Midpoint** | **OpenStreetMap Photon (`photon.komoot.io`) + Client Haversine** | Free location lookup & client-side geographic midpoint calculation with graceful offline fallback. |
| **AI & Social Discovery** | **User-Owned AI Per Participant** (Smart Instant Mode + **Gemini 2.5 Flash Free API w/ Google Search Grounding** + **OpenRouter OAuth PKCE** + BYOK OpenAI/Anthropic + Local Ollama) | Each participant connects their own free Gemini key or 1-click OpenRouter account stored strictly on-device (`localStorage`), keeping developer AI costs at **$0 forever**. |
| **Editorial Date Invites** | **UTF-8 Base64URL Self-Contained Links (`?invite=<token>`) + Client-Side `.ics`** | Invitations encode venue, coordinates, theme, font pairing, date/time, and personal note directly in the share URL—zero database writes needed to view, RSVP, open Apple/Google Maps, or download an RFC 5545 `.ics` file. |
| **Live Co-Planning Sync** | **Firebase Firestore Spark Free** *(optional multi-device upgrade)* | No credit card required; `onSnapshot()` listeners + Anonymous Auth + 14-day TTL handle live couple rooms well within Spark free quotas. |
| **Typography & Assets** | **Bundled `@fontsource` Fonts** (`Quicksand`, `Nunito`, `Fredoka`, `M PLUS Rounded 1c`, `Fraunces`) | Zero external font CDNs; crisp rounded high-legibility typography (`15.5px` body, `14px+` pills/pins) works offline on iPhone Home Screen. |
