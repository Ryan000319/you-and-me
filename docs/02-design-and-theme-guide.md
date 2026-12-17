# You & Me — Romantic Soft Boutique Design & Theme Guide

> **Design North Star**: *Japanese patisserie stationery meets warm café charm and Apple Design Award craft — genuinely cutesy, romantic, soft, and friendly, with zero cold corporate minimalism and zero emoji AI slop.*

---

## 1. The Romantic Soft Boutique Manifesto

**You & Me** is made for two people deciding where to eat, walk, and linger together. An earlier purely editorial direction felt too austere; generic kawaii apps drown in cheap emojis. Our visual language lives in the sweet spot—**hand-crafted patisserie warmth**:

1. **Soft, Cutesy & Romantic — Never Cold or Corporate**
   Zero harsh `#000000` black buttons, black map pins, or clinical gray SaaS borders. Every primary button, active map capsule, and focus halo blooms in dusty peony rose, coral-blush, or rose-quartz with warm cocoa-plum inks and rose-tinted shadows.
2. **Human-Crafted Boutique Detail — Zero Emoji UI Chrome**
   Unicode emojis are never used in headers, buttons, pins, tabs, or badges (`0` emoji pictographs across the UI). Charm comes from custom artisanal artwork—a watercolor clinking-teacups medallion, an embossed pastel wax seal, and bespoke `1.5px`-stroke culinary & heart-compass SVG icons.
3. **Pillowy Surfaces & Tinted Daylight Shadows**
   Generous rounded corners (`14px–24px` cards, `999px` pillowy capsules) float on creamy vanilla-blush, apricot-milk, or velvety twilight-plum canvases with soft rose- and honey-tinted ambient shadows (`rgba(201, 102, 128, 0.12)`).
4. **Affectionate, Human Microcopy**
   Labels speak like two people sharing a booth rather than enterprise software: *Our Date Ideas*, *New Date Idea*, *Ask Together*, *Halfway for us · 12 min*, *Saved Together*, and *Send Date Invite*.
5. **Authentic Photography & Storyboard Pastel Cartography**
   Real, appetizing food photography sits inside patisserie-framed cards over a romantic pastel map featuring sakura-lined canals, a curved dashed walking path uniting *You* and *Me* at a glowing heart-compass midpoint, and tidy understated social proof chips.

---

## 2. Artisanal Brand Craft, Iconography & Microcopy

### Bespoke Brand Assets
- **Watercolor Clinking-Teacups Emblem** (`../mockups/images/brand-emblem.png`):
  Two delicate hand-painted teacups clinking warmly, housed inside a circular cream medallion (`32×32px`) with a `1px` dusty-rose rim (`mix-blend-mode: multiply` on light themes; soft cream medallion backing in *Starlit Lavender*) beside the curved serif **You & Me** wordmark.
- **Embossed Pastel Wax Seal** (`../mockups/images/date-seal.png`):
  A tactile botanical-heart wax seal (`44×44px–52×52px`) stamped onto the **Date Invite** keepsake card. At rest during composition it sits softly translucent; upon tapping `Count me in`, it blooms into full embossed relief alongside the `Accepted · Added to Our Dates` ribbon.

### `1.5px` Culinary & Romantic SVG Icon Family
All interactive chrome uses custom inline SVGs (`16×16` and `20×20` optical grids, `1.5px` stroke, `stroke-linecap="round"`, `stroke-linejoin="round"`):
- **Culinary Pin Mini-Icons**: Steaming teacup (cafés & matcha), ceramic noodle bowl (ramen & broth), fork & basil leaf (pasta & bistro), and clinking coupe glass (evening rooftops & wine bars).
- **Romantic Navigation Glyphs**: Heart-compass midpoint rose, Ribbon-heart (`Saved Together`), Envelope with wax seal (`Send Date Invite`), Overlapping teacup rings (`Invite to Table`), and clean platform glyphs for Google Maps, TikTok, Instagram, Facebook, and Xiaohongshu.

### Warm Microcopy Dictionary

| Cold SaaS Label *(Avoid)* | You & Me Romantic Boutique Copy *(Use)* |
| :--- | :--- |
| `Sessions` / `Threads` | `Our Date Ideas` |
| `+ New Session` | `New Date Idea` |
| `Run Craving Query` | `Ask Together` |
| `1 Active User` | `Just you · Invite your person` |
| `Midpoint · 12m` | `Halfway for us · 12 min` |
| `Bookmark` / `Save` | `Save Together` / `Saved Together` |
| `Create Event` | `Send Date Invite` |
| `Event Invitation` | `A Little Date For Two` |

---

## 3. Three Lush, Romantic Boutique Themes

All three themes share one CSS custom-property token architecture and uphold **zero harsh `#000` black chrome**—using rich cocoa-plum, espresso-cocoa, or moonlight cream inks for effortless WCAG AA/AAA readability.

### Theme 1: `patisserie` — Blush Patisserie *(Default — Vanilla, Peony & Pistachio)*
*Soft as a ribbon-tied Tokyo patisserie box—vanilla-blush cream, rose-milk panels, dusty peony rose CTAs, and pistachio sage accents.*

| Semantic Token | CSS Variable | Value | Usage & Feel |
| :--- | :--- | :--- | :--- |
| App Canvas | `--bg-canvas` | `#FFF7F5` | Vanilla-blush primary workspace |
| Sidebar / Soft Well | `--bg-subtle` | `#FDF0EE` | Rose-cream left rail, chip wells, input tray |
| Pillowy Card | `--bg-surface` | `#FFFFFF` | Pure pillowy white Place Cards, modals, pins |
| Frosted Pill Chrome | `--bg-glass` | `rgba(255, 247, 245, 0.88)` | Translucent floating map pills (`blur(18px)`) |
| Primary Ink | `--ink-primary` | `#462E34` | Warm cocoa-plum headings & body (`10.8:1` contrast) |
| Secondary Ink | `--ink-secondary` | `#876A71` | Soft mauve-umber metadata & descriptions |
| Muted Ink | `--ink-muted` | `#B0949B` | Gentle rose-taupe timestamps & map captions |
| Primary Romantic Accent | `--accent-primary` | `#DF6C88` | Dusty peony rose active pins, primary CTAs, hearts |
| Blush Wash | `--accent-primary-soft` | `#FFE9EE` | Your chat bubbles, pin focus halo, active rows |
| Secondary Botanical | `--accent-secondary` | `#6B9E7E` | Pistachio sage open status & accepted seal |
| Pistachio Wash | `--accent-secondary-soft` | `#EAF5EE` | Partner chat bubble tint & botanical tags |
| Warm Highlight | `--accent-warm` | `#F5B789` | Honey-peach star ratings & warm candle accents |
| Soft Keyline | `--border-hairline` | `#F3DCE0` | Delicate `1px–1.5px` rose-cream border |
| Rose-Tinted Shadow | `--shadow-float` | `0 12px 30px -6px rgba(201, 102, 128, 0.12), 0 2px 6px rgba(70, 46, 52, 0.04)` | Soft patisserie lift |
| Cartography Tokens | `--map-*` | Land `#FFF4F1` · Roads `#FFFFFF` · Canal `#DCEEF5` · Parks `#E6F3EA` · Sakura `#FFD9E2` | Romantic sakura-canal pastel map |

---

### Theme 2: `peach` — Peach Milk & Honey *(Sunlit Apricot Café)*
*Golden afternoon café warmth—apricot-cream paper, warm butter-milk sidebars, coral-blush pins, matcha leaf, and honey marigold.*

| Semantic Token | CSS Variable | Value | Usage & Feel |
| :--- | :--- | :--- | :--- |
| App Canvas | `--bg-canvas` | `#FFF8F0` | Sunlit apricot-cream main canvas |
| Sidebar / Soft Well | `--bg-subtle` | `#FBEEDF` | Warm butter-milk left rail & recessed trays |
| Pillowy Card | `--bg-surface` | `#FFFFFF` | Crisp cream-white floating cards & capsules |
| Frosted Pill Chrome | `--bg-glass` | `rgba(255, 248, 240, 0.88)` | Frosted afternoon glass (`blur(18px)`) |
| Primary Ink | `--ink-primary` | `#49322B` | Warm espresso-cocoa text (`10.6:1` contrast) |
| Secondary Ink | `--ink-secondary` | `#8B6D62` | Cinnamon-latte secondary copy & snippets |
| Muted Ink | `--ink-muted` | `#B3968A` | Toasted almond placeholders & micro-labels |
| Primary Romantic Accent | `--accent-primary` | `#E07464` | Coral-blush rose active pins & primary buttons |
| Coral-Blush Wash | `--accent-primary-soft` | `#FFEBE6` | Soft peach-blush chat bubbles & pin halo |
| Secondary Botanical | `--accent-secondary` | `#6E9B7B` | Fresh matcha leaf availability & partner cue |
| Matcha Wash | `--accent-secondary-soft` | `#EBF4ED` | Soft matcha-milk partner bubble & badge wash |
| Warm Highlight | `--accent-warm` | `#E6A64E` | Honey marigold stars & seal accents |
| Soft Keyline | `--border-hairline` | `#F2DEC9` | Warm biscuit-apricot `1px–1.5px` keyline |
| Warm Honey Shadow | `--shadow-float` | `0 12px 30px -6px rgba(204, 118, 92, 0.12), 0 2px 6px rgba(73, 50, 43, 0.04)` | Sunlit café float |
| Cartography Tokens | `--map-*` | Land `#FFF5E9` · Roads `#FFFFFF` · Canal `#DDEFF2` · Parks `#E7F2E4` · Blossoms `#FFE0D4` | Golden-hour stroll cartography |

---

### Theme 3: `lavender` — Starlit Lavender *(Dreamy Date-Night Dark)*
*Cozy rooftop & twilight-stroll romance—velvety twilight plum and rosewood-mauve illuminated by moonlight cream, rose-quartz, fairy-light peach, and moonlit mint.*

| Semantic Token | CSS Variable | Value | Usage & Feel |
| :--- | :--- | :--- | :--- |
| App Canvas | `--bg-canvas` | `#241C30` | Velvety twilight plum backdrop |
| Sidebar / Soft Well | `--bg-subtle` | `#302540` | Rosewood-mauve sidebar & cozy wells |
| Pillowy Card | `--bg-surface` | `#3A2D4D` | Elevated plum-velvet card & pin surface |
| Frosted Pill Chrome | `--bg-glass` | `rgba(48, 37, 64, 0.86)` | Starlit frosted glass (`blur(20px)`) |
| Primary Ink | `--ink-primary` | `#FFF3F7` | Moonlight cream text (`13.2:1` contrast) |
| Secondary Ink | `--ink-secondary` | `#CEBED9` | Soft lilac-mist descriptions & chips |
| Muted Ink | `--ink-muted` | `#9A88AA` | Quiet twilight-mauve timestamps & street labels |
| Primary Romantic Accent | `--accent-primary` | `#F29CB4` | Rose-quartz active pins, primary CTAs, hearts |
| Rose-Quartz Wash | `--accent-primary-soft` | `rgba(242, 156, 180, 0.16)` | Soft glowing rose-quartz bubble & halo |
| Secondary Botanical | `--accent-secondary` | `#9AD4BE` | Moonlit mint open status & partner accent |
| Moonlit Mint Wash | `--accent-secondary-soft` | `rgba(154, 212, 190, 0.15)` | Translucent mint partner bubble & seal fill |
| Warm Highlight | `--accent-warm` | `#F9C89B` | Fairy-light peach stars & lantern glow |
| Soft Keyline | `--border-hairline` | `rgba(255, 243, 247, 0.12)` | Delicate moonlit rose specular rim |
| Twilight Shadow | `--shadow-float` | `0 16px 36px -6px rgba(14, 9, 22, 0.48), inset 0 1px 0 rgba(255, 243, 247, 0.07)` | Plush evening depth |
| Cartography Tokens | `--map-*` | Land `#281F36` · Roads `#362A47` · Canal `#202B3D` · Parks `#263536` · Sakura `rgba(242,156,180,0.28)` | Lantern-lit evening canal map |

---

### Theme Mood Comparison

| Dimension | Blush Patisserie *(Default)* | Peach Milk & Honey | Starlit Lavender *(Date Night)* |
| :--- | :--- | :--- | :--- |
| **Romantic Mood** | Strawberry shortcake & peony stationery | Sunny brunch & honeyed milk tea | Rooftop fairy lights & evening canal walk |
| **Primary CTA / Active Pin** | Dusty Peony Rose `#DF6C88` | Coral-Blush Rose `#E07464` | Glowing Rose-Quartz `#F29CB4` |
| **Ink Warmth** | Cocoa-Plum `#462E34` | Espresso-Cocoa `#49322B` | Moonlight Cream `#FFF3F7` |
| **Partner Accent** | Pistachio Sage `#6B9E7E` | Matcha Leaf `#6E9B7B` | Moonlit Mint `#9AD4BE` |

---

## 4. Friendly Rounded UI Sans & Romantic Display Serif

Pairing a **soft rounded UI sans-serif** with a **curved romantic serif** (including true italics for date notes and subheadings) makes every button feel friendly to tap while giving restaurant cards and invitations keepsake elegance.

### Font Stacks
- **Romantic Display & Stationery Serif (`--font-serif`)**:
  `"Iowan Old Style", "Palatino Linotype", "Newsreader", "Book Antiqua", Georgia, serif`
  *Used for the `You & Me` wordmark, Place Card titles, `A Little Date For Two` invitation headings, and italic personal notes.*
- **Rounded Friendly UI Sans (`--font-sans`)**:
  `ui-rounded, "SF Pro Rounded", "Quicksand", "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif`
  *Used for buttons, pill chips, chat bubbles, map pins, and bilingual Xiaohongshu snippets.*

### Numeric Alignment (`tabular-nums`)
All ratings (`4.9`), distances (`12 min`), review counts (`1.8k`), and invitation times (`7:30 PM`) enforce `font-variant-numeric: tabular-nums` so numbers stay tidy inside rounded capsules.

### Typographic Scale

| Element | Font Role | Desktop / iOS Size | Weight | Line Height | Tracking | Style Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Brand Wordmark (`You & Me`) | `--font-serif` | `19px` / `18px` | `600` | `1.1` | `-0.015em` | Paired with teacup medallion |
| Place & Invite Title | `--font-serif` | `21px` / `19px` | `600` | `1.22` | `-0.015em` | Warm cocoa-plum / moonlight ink |
| Romantic Pull-Quote & Note | `--font-serif` (italic) | `14px` / `13.5px` | `400` | `1.5` | `0` | Expressive true italic |
| Section Header (`Our Date Ideas`) | `--font-sans` | `12px` / `11.5px` | `700` | `1.2` | `+0.04em` | Friendly rounded terminals |
| Chat Bubbles & Body Copy | `--font-sans` | `13.5px` / `14.5px` | `500` | `1.52` | `0` | Soft approachable weight |
| Pill Buttons & Craving Chips | `--font-sans` | `12.5px` / `12.5px` | `600` | `1.2` | `0` | Pillowy `999px` / `12px` radii |
| Culinary Map Capsule (`4.9`) | `--font-sans` | `12px` / `12px` | `700` | `1.0` | `-0.01em` | `tabular-nums` |
| Social Proof Chip | `--font-sans` | `11.5px` / `11px` | `600` | `1.2` | `0` | `tabular-nums` |

---

## 5. Romantic Pastel Cartography & Pillowy Culinary Pins

### Storyboard Pastel Map Elements
1. **Sakura-Lined Canal & Botanical Parks**: Soft curved waterways (`--map-water`) bordered by clustered pastel sakura tree canopies (`#FFD9E2` in light themes, soft rose-quartz glow in *Starlit Lavender*) and rounded sage park polygons.
2. **Dashed Couple Walking Path (`You` & `Me` -> Heart Midpoint)**:
   Two small labeled origin badges (`You` in soft rose, `Me` in pistachio/mint) connect via gentle curved dashed paths (`stroke-dasharray: 4 5`, `1.5px` stroke) to the central **Heart-Compass Midpoint** (`Halfway for us · 12 min`), surrounded by a soft pulsing blush aura ring.
3. **Quiet Neighborhood Labels**: Softly tracked neighborhood names (`DAIKANYAMA`, `NAKAMEGURO`, `EBISU`) in `--ink-muted` positioned strictly clear of all pins and portrait mobile edges.

### Pillowy Porcelain-and-Rose Culinary Pins
- **Resting Capsule**: Pillowy white/plum surface (`height: 30px`, `padding: 0 11px`, `border-radius: 999px`), `1.5px solid var(--border-hairline)`, rose-tinted float shadow, housing a `13px` `1.5px`-stroke culinary SVG icon (teacup, noodle bowl, pasta fork, or wine glass) + venue short-name + honey-peach star dot & `tabular-nums` rating (`4.9`), anchored by a soft rounded bottom pointer nib.
- **Selected / Active Capsule**: Blooms into `--accent-primary` (dusty peony rose `#DF6C88` / coral-blush `#E07464` / rose-quartz `#F29CB4` — **never black**) with crisp light/dark-plum ink, gentle `scale(1.07)` spring lift (`cubic-bezier(0.34, 1.56, 0.64, 1)`), and a `4px` blush halo (`0 0 0 4px var(--accent-primary-soft)`).

### Soft Framed Food Photography & Social Proof Chips
- **Authentic Photography**: `16:10` real dish photos (`../mockups/images/foods/{ramen,matcha,pasta,bistro}.jpg`) framed with `14px` rounded corners, soft warm gradient placeholders, and an optional frosted rose-cream price/open pill.
- **Friendly Understated Social Chips**: `25px`-tall rounded pills (`border-radius: 999px`, `--bg-subtle` fill, `1px solid var(--border-hairline)`) combining a clean `1.5px` platform SVG icon with concise `tabular-nums` social proof (`Google · 4.9 (1.4k)`, `Xiaohongshu · 1.8k saves`, `TikTok · Handmade yuzu ramen`, `Instagram · Canal terrace`, `Facebook · Neighborhood favorite`), dynamically filtered by **Settings → Connected Social Apps**.

---

## 6. Co-Planning Chat Bubbles & Keepsake Date Invite Stationery

### Shared Presence & Soft 3-Way Chat Bubbles ("Invite to Table")
- **Header Presence Pill**: Overlapping circular monogram rings (`Y` in dusty rose + `M` in pistachio/mint) beside `Maya is viewing` (or `Just you · Invite your person` before a partner joins) and a soft rose `Invite` pill button.
- **Gentle 3-Way Bubble Palette**:
  - **You**: Right-aligned pillowy bubble (`18px 18px 6px 18px` radius) in `--accent-primary-soft` blush wash with `1px` delicate rose border and `--ink-primary` text.
  - **Partner (`Maya`)**: Left-aligned pillowy bubble (`18px 18px 18px 6px` radius) in `--accent-secondary-soft` pistachio/mint wash with `M` monogram badge and `MAYA` rounded header.
  - **Concierge**: Full-width pillowy `--bg-surface` card (`18px` radius, `--shadow-float`) with teacup/spark-ring SVG badge and clickable inline restaurant mini-cards that immediately bounce and select pins on the map.

### Keepsake Date Invite Stationery Card ("A Little Date For Two")
Opened via `Send Date Invite` on any Place Detail Card, the live stationery preview feels like a romantic keepsake ticket worth saving:

```text
╭─────────────────────────────────────────────╮
│  ╭─── · ───────────────────────────── · ───╮ │  <- Scalloped / botanical double-hairline trim
│  │        [ A Little Date For Two ]        │ │  <- Soft blush satin pill ribbon
│  │  ┌───────────────────────────────────┐  │ │
│  │  │    16:10 Framed Dish Photograph   │  │ │  <- Real food art (12px rounded corners)
│  │  └───────────────────────────────────┘  │ │
│  │            Afuri Nakameguro             │ │  <- 22px Romantic Serif title
│  │         Dinner & Canal Walk · $$        │ │
│  │  ──────────────────┬──────────────────  │ │
│  │  WHEN              │ TIME               │ │  <- Soft rose hairline 2x2 grid
│  │  Fri, Oct 18       │ 7:30 PM            │ │     (tabular-nums)
│  │  ──────────────────┼──────────────────  │ │
│  │  OUR SPOT          │ MEET               │ │
│  │  Afuri             │ Halfway · 12 min   │ │
│  │  ──────────────────┴──────────────────  │ │
│  │  "Thought we could share yuzu ramen by  │ │  <- Italic serif personal note
│  │   the sakura canal, then matcha after." │ │
│  │                                  (Seal) │ │  <- Embossed Pastel Wax Seal (date-seal.png)
│  │   [ Count me in ]  [ Another time ]     │ │  <- Dusty-rose primary RSVP (never black)
│  ╰─── · ───────────────────────────── · ───╯ │
╰─────────────────────────────────────────────╯
```

- **Keepsake Details**: Delicate corner notches / double-hairline botanical border, soft blush ribbon (`A Little Date For Two`), live-updating italic personal note, and the embossed pastel wax seal (`../mockups/images/date-seal.png`).
- **RSVP & Calendar Flow**: Tapping `Count me in` highlights the embossed wax seal, unveils a pistachio/rose-quartz `Accepted · Saved to Our Dates` ribbon, and drops a keepsake confirmation card into the shared chat; `Copy Invite Link` and RFC 5545 `Download .ics` let couples add the date to Apple or Google Calendar in one tap.

---

## 7. Desktop 3-Pane & iOS-First Responsive Anatomy

### Desktop 3-Pane Boutique Workspace (`≥ 1024px`)
- **Top Bar (`56px`)**: Left: Watercolor clinking-teacups medallion (`brand-emblem.png`) + serif `You & Me`. Center: Soft pill Theme Switcher (`Blush Patisserie` | `Peach Milk & Honey` | `Starlit Lavender`) + `Desktop | iOS` view toggle. Right: Friendly `Settings` pill with live connected AI dot.
- **Left Pane — `Our Date Ideas` (`272px`)**: `--bg-subtle` rose-cream/butter-milk rail with `New Date Idea` dusty-rose pill button, `Saved Together` heart counter (`tabular-nums`), collapsible 2-person **Craving Mixer** (`Ask Together`), and cozy date threads.
- **Center Pane — Romantic Pastel Map (`flex: 1`)**: Sakura-lined canal cartography, top-left soft filter pills, `You` & `Me` dashed couple path to `Halfway for us · 12 min`, pillowy culinary pins, and the floating **Place Detail Card** (`352px` wide, `20px` rounded corners, real food photo, romantic serif title, italic quote, social chips, and `Save Together` / `Send Date Invite` / `Poll` actions).
- **Right Pane — Shared Dining Chat (`368px`)**: Presence pill (`Just you · Invite your person` -> `Y + M · Maya is viewing`), AI model pill (`Gemini`, `ChatGPT`, `Claude`, `OpenRouter`), soft 3-way chat bubbles with inline clickable place cards, hidden-scrollbar craving chips, and a rounded dusty-rose send button.

### iOS-First Native Layout (`375px–430px`)
- **Full-Bleed Romantic Map (`100dvh`)**: Extends seamlessly under the Dynamic Island with frosted blush-cream floating pills (`Our Date Ideas` drawer trigger, active date title, `Settings`).
- **Non-Overlapping Upper Viewport Pins**: Culinary capsules, sakura canal labels, and the `Halfway for us` heart-compass midpoint sit cleanly in the upper `16%–46%` safe band with zero collisions.
- **3-Detent Pillowy Bottom Sheet (`Peek` / `Half 52%` / `Full 88%`)**: Rounded `24px` top corners, soft rose grabber bar, segmented `Selected Spot | Our Chat` pill, and compact photo framing so `Save Together`, `Send Date Invite`, and `Poll` sit completely unclipped above the iOS Home Indicator.

---

## 8. Visual Concept & Artisanal Asset References

### Desktop 3-Pane Concept — *Blush Patisserie*
![You & Me Desktop 3-Pane Romantic Soft Boutique Mockup in Blush Patisserie](../mockups/images/desktop-romantic-patisserie.png)

- **Highlights**: Vanilla-blush `#FFF7F5` and rose-cream `#FDF0EE` 3-pane sanctuary with watercolor teacup medallion, `Our Date Ideas` & `Ask Together` mixer, sakura-canal map with dashed couple path to the glowing heart midpoint, pillowy dusty-rose culinary pins, real food photography Place Card, and warm 3-way co-planning chat.

### iOS Mobile Concept — *Blush Patisserie*
![You & Me iOS Mobile Romantic Soft Boutique Mockup in Blush Patisserie](../mockups/images/ios-romantic-patisserie.png)

- **Highlights**: iPhone viewport with full-bleed pastel sakura map, non-overlapping pillowy culinary capsules & `Halfway for us` heart midpoint, frosted blush header pills, and a soft rounded bottom sheet with unclipped `Save Together` and `Send Date Invite` actions.

### Artisanal Brand & Photography Assets
- `../mockups/images/brand-emblem.png` — Watercolor clinking-teacups brand medallion
- `../mockups/images/date-seal.png` — Embossed pastel botanical-heart wax seal for Date Invites
- `../mockups/images/foods/ramen.jpg` — Yuzu shio ramen in ceramic bowl
- `../mockups/images/foods/matcha.jpg` — Ceremonial matcha latte & patisserie sweet
- `../mockups/images/foods/pasta.jpg` — Handmade pasta for two
- `../mockups/images/foods/bistro.jpg` — Candlelit small plates & wine


---

## 9. Rounded & High-Legibility Typography System (Phase 1 PWA)

### Why We Upgraded to Bundled Rounded Fonts & Larger Optical Sizes
System `ui-rounded` only renders true rounded letterforms on Apple devices (falling back to square-terminal geometric fonts on Windows and Android), while `11px–13.5px` fine print causes squinting when two people share a phone screen over dinner. For the Phase 1 PWA, **You & Me** bundles self-hosted `@fontsource` WOFF2 fonts (100% offline-capable, zero external Google Fonts CDN calls) and raises the entire typographic scale so **no label anywhere drops below `13px`**.

### Three Live-Switchable `@fontsource` Pairings (`[data-font]`)
Users can switch font personalities live in one tap from the top header bar or Settings:

| Pairing Key | Bundled `@fontsource` Packages & Weights | Personality & Ideal Feel |
| :--- | :--- | :--- |
| **`quicksand`** *(Default)* | **Quicksand** (`500, 600, 700`) + **Nunito** (`500, 600, 700, 800`) | Airy patisserie rounded headings & pills paired with Nunito's tall x-height for effortless chat and review reading. |
| **`fredoka`** | **Fredoka** (`500, 600`) + **Nunito** (`500, 600, 700, 800`) | Plump, cushiony stationery charm on titles, Match % badges, and culinary map capsules while keeping body copy crisp. |
| **`mplus`** | **M PLUS Rounded 1c** (`500, 700`) + **Fraunces** (`600, 600-italic`) | Warm soft-serif romantic curves (*Fraunces*) for titles & date invites paired with native bilingual Japanese/CJK rounded UI sans (*M PLUS Rounded 1c*). |

### High-Legibility Type Scale (Zero Sub-`13px` Microcopy)

| UI Surface | Desktop / iOS Size | Weight | Line Height | Numeric & Optical Rules |
| :--- | :--- | :--- | :--- | :--- |
| Place Card, Invite & Modal Titles | `23px–25px` | `600–700` | `1.2` | `-0.015em` tracking, soft rounded or Fraunces terminals |
| Brand Wordmark & Pane Headers | `20px–22px` | `600–700` | `1.18` | Paired with `38px` teacup medallion |
| Base Body, Chat Bubbles & Quotes | `15.5px` | `500` | `1.55` | Comfortable arm's-length phone & laptop reading |
| Primary Buttons, Chips & Composer | `14.5px–15px` | `600–700` | `1.25` | Generous `10px–16px` pill padding |
| Map Capsules, Social Chips & Match % | `14px` *(min)* | `600–700` | `1.2` | Mandatory `font-variant-numeric: tabular-nums` |
| Timestamps & Discovery Step Counts | `14px` | `600` | `1.2` | `tabular-nums`, high-contrast `--ink-secondary` |
| Section Eyebrows (`OUR DATE IDEAS`) | `13px` *(strict floor)* | `700` | `1.2` | `+0.03em` tracking; **zero `< 13px` text in the app** |

---

## 10. Addictive "Behind the Scenes" AI Discovery Flow & Collectible Micro-Delights

### Turning Search Latency into Transparent Anticipation
Instead of hiding behind a generic three-dot spinner, every AI turn—whether triggered by a craving chip, a 2-person **Craving Mixer**, a pasted TikTok/Instagram/Xiaohongshu/Maps URL, or **Surprise Us**—renders an interactive **Behind the Scenes Discovery Flow** card right above the assistant's conversational reply.

```text
╭───────────────────────────────────────────────────────────────────╮
│  [Check] Explored 5 apps · 42 signals · 2.1s          [Collapse]  │  <- 14px tabular-nums header
│  ───────────────────────────────────────────────────────────────  │
│  Parsed Cravings:  ( cozy )  ( ramen )  ( < $25 )  ( halfway )    │  <- Stage A: Intent Pills (14px)
│                                                                   │
│  (v) Google Maps & OSM   Verified hours, lat/lng & 4.8+ ratings   │  <- Stage B: Celadon check (done)
│  (v) Xiaohongshu (小红书) 1.8k saves · "Must-order yuzu shio" [>] │     + clickable grounded URL pill
│  (o) TikTok              Scanning creator videos & viral bowls... │  <- Pulsing dusty-rose scanner ring
│  ( ) Instagram           Queued · Canal terrace & lighting tags   │  <- Respects enabledSocialApps
│                                                                   │
│  ╭─────────────────────────────────────────────────────────────╮  │
│  │  98% Consensus Match · 4/5 apps agree on Afuri Nakameguro   │  │  <- Stage C: Consensus -> Map flyTo
│  ╰─────────────────────────────────────────────────────────────╯  │
╰───────────────────────────────────────────────────────────────────╯
```

### 3-Stage Live Visual Pipeline Specification

1. **Stage A — Parsed Craving Chips**:
   - Appears within `120ms` of submission as `14px` rounded `--accent-primary-soft` blush pills (`cozy`, `ramen`, `under $25`, `halfway`, or `Extracted from Xiaohongshu link`), reassuring both partners that their shared constraints were captured accurately.
2. **Stage B — Animated Connected-App Scan Nodes**:
   - Dynamically mirrors **Settings → Connected Social Apps** (`maps`, `xhs`, `tiktok`, `instagram`, `facebook`): toggling off an app immediately excludes it from both future Discovery Flows and Place Card badges.
   - **Three Tactile Node States**:
     - **Queued (`pending`)**: Quiet `1px` `--border-hairline` row at `65%` opacity.
     - **Live Scanning (`scanning`)**: Features an `18px` **pulsing dusty-rose scanner ring** (`--accent-primary` stroke with a breathing `--accent-primary-soft` outer halo) beside a `1.75px` rounded platform icon and live action copy.
     - **Resolved (`done`)**: Transitions smoothly into a **pistachio / celadon sage checkmark circle** (`--accent-secondary` on `--accent-secondary-soft`), revealing the `tabular-nums` signal count (`1.8k saves`, `420k views`) and dish snippet. When powered by live Google Gemini Search Grounding, resolved nodes also surface clickable source citation pills (`14px` rounded link chips with external-arrow SVG).
   - **Auto-Expand / Tidy Collapse**: Remains expanded while scanning so users watch signals accumulate in real time, and stays one-tap collapsible (`Explored 5 apps · 42 signals · 2.1s`) so long chat threads remain calm.
3. **Stage C — Consensus Match % & Staggered Map Pin Drops**:
   - Culminates in a warm rose-cream **Consensus Merge** bar (`98% Match · 4/5 apps agree`) that triggers MapLibre GL's smooth `flyTo` camera glide while dropping matching porcelain-and-rose culinary capsules (`4.9 · 98%`) onto the map in an `80ms` staggered spring sequence (`cubic-bezier(0.34, 1.56, 0.64, 1)`).

### Collectible Progress & Spontaneous Couple Micro-Delights

- **Foodie Passport Stamp (`Been Here` Wax-Seal Milestone)**:
  - Alongside `Saved Together`, each Place Detail Card features a `Been Here` collectible stamp toggle. Marking a date spot visited presses a warm embossed wax-seal badge (`/images/date-seal.png` motif + pistachio/rose-quartz check ribbon) onto the venue and increments the **Foodie Passport Stamps** progress pill in the `Our Date Ideas` sidebar (`3 / 8 Stamps`, `14px` `tabular-nums`), turning completed dates into an affectionate shared keepsake book.
- **`Surprise Us` Spontaneous Craving Spin**:
  - Anchored in the `Our Date Ideas` sidebar with a rounded compass-sparkle `1.75px` SVG icon (zero emojis), tapping **Surprise Us** animates a quick, joyful shuffle through curated couple date prompts (*"Cozy canal-side ramen & matcha walk"*, *"Candlelit handmade pasta halfway for us"*, *"Trending Xiaohongshu patisserie & sunset terrace"*) and immediately launches the live 3-stage **Behind the Scenes Discovery Flow** to spotlight a fresh 95%+ consensus pick on the map.


---

## 11. Focused Spatial Architecture: Dynamic Island, Bottom-Left Settings & Progressive Disclosure

### 11.1 Eliminating Top-Bar Clutter for a Full-Bleed `100vh` 3-Column Canvas
When a full-width top toolbar stacks brand chrome, theme pills, font pills, viewport toggles, and settings buttons above three already-active columns, the eye has nowhere calm to rest. Drawing from *Apple Maps*, *Arc*, *Linear*, and *Claude Desktop*, **You & Me** removes the full-width top header bar completely in favor of a serene `100vh` edge-to-edge spatial layout:

```text
+-----------------------+-----------------------------------------------+-------------------------+
|  [oo] You & Me    [+] |          ╭─────────────────────────╮          | Ask Together   [Invite] |
|  ───────────────────  |          │ (o) Near Nakameguro  v  │          | ─────────────────────── |
|  [Chats|Saved|Stamps] |          ╰─────────────────────────╯          |                         |
|                       |                 Dynamic Island                |  Soft 3-Way Chat        |
|  • Friday Canal Date  |                                               |  + Collapsible          |
|  • Rainy Ramen Walk   |         (You) - - - (Halfway) - - - (Me)      |    Discovery Flow       |
|  • Matcha & Pastries  |                                               |                         |
|                       |   +---------------------------------------+   |                         |
|                       |   | [Food Photo]               [98% Match]|   |                         |
|                       |   | Afuri Nakameguro                      |   |                         |
|                       |   | 4.9 · 6 min walk · Open until 21:30   |   |                         |
|                       |   | Maps · XHS · TikTok · IG  [Why 5 >]   |   | ─────────────────────── |
|  ───────────────────  |   | [ Directions ^ ] [Date Invite] [♡][*] |   | [2-Person] [Surprise]   |
|  (*) Instant AI · Set |   +---------------------------------------+   | [Ask together...    ->] |
+-----------------------+-----------------------------------------------+-------------------------+
  Left Rail (100vh)               Full-Height Map Canvas (100vh)            Calm Chat (100vh)
```

### 11.2 Floating Morphing Dynamic Island (Top-Center Over Map)
Hovering centered `16px` below the top map edge (`backdrop-filter: blur(20px)`, `--bg-glass`, rose/plum ambient shadow), the **Dynamic Island** consolidates location context, live background activity, and appearance preferences into one spring-animated surface (`cubic-bezier(0.32, 0.72, 0, 1)`):

1. **Resting Compact Pill (`44px` height)**:
   - Displays a `1.75px` rounded pin icon, current dining area (`Near Nakameguro`), subtle status dot, and chevron (`14px+` rounded sans).
2. **Live Activity Morph**:
   - **During AI Discovery Flow**: Smoothly widens to mirror live background progress (`Checking Xiaohongshu · 3/5`) with a thin animated dusty-rose progress track along the bottom rim.
   - **During Co-Planning**: Surfaces compact overlapping `Y + M` monogram rings right inside the pill whenever a partner joins the shared table.
3. **Expanded Control Panel** *(click to open; outside click or `Escape` to close)*:
   - **Location Auto-Detect & City Search**: Features a 1-tap **`Locate Me`** GPS trigger (auto-detecting coordinates, querying nearby OpenStreetMap Overpass dining spots, and gliding the camera via `flyTo`), a live neighborhood/city search field, and quick city chips (`Nakameguro`, `Shibuya`, `Singapore`, `Kuala Lumpur`).
   - **Tucked-Away Appearance & View Controls**: Houses compact theme color swatches (*Blush Patisserie*, *Peach Milk & Honey*, *Starlit Lavender*), the 3-way rounded font selector (*Quicksand*, *Fredoka*, *M PLUS*), and the *Desktop / iOS Preview* toggle—always one tap away, never cluttering the main workspace.
   - **iOS Continuity**: In iOS Mobile view, docks naturally beneath the iPhone Dynamic Island / status bar as a native interactive capsule.

### 11.3 Decluttered Left Rail, Bottom-Left Settings Dock & Calm Right Composer
- **Focused Left Rail (`Chats | Saved | Passport`)**:
  - Top row locks up the `38px` circular watercolor teacup medallion (`brand-emblem.png`), `You & Me` wordmark, and a compact `+` New Chat button.
  - A single 3-segment pill (`Chats` | `Saved` | `Passport`) replaces stacked stat cards so only one clean list renders at a time.
- **Bottom-Left Settings Dock**:
  - Anchored permanently at the bottom of the Left Rail (inspired by *Claude Desktop* and *Linear*), displaying the active AI provider's live status dot (`Instant AI`, `Gemini`, `OpenRouter`, etc.) alongside the `Settings` trigger.
- **Calm Single-Line Right Chat & Composer Toolbar**:
  - The Right Chat header stays strictly single-line (`Ask Together` with `white-space: nowrap` + compact `Invite` pill; partner `Y + M` badge appears only when active).
  - **Craving Mixer (2 People)** and **Surprise Us** move out of the sidebar into quiet toolbar toggles inside the bottom chat composer—opening a tidy 2-input popover above the text box only when toggled on.

### 11.4 Serene Place Detail Card: Progressive Disclosure & 1-Tap `Directions` Popover
To prevent card fatigue and button wrapping, the floating Place Detail Card defaults to a calm, scannable summary:
- **Progressive Disclosure (`Why 5 apps love it`)**:
  - Default view shows ONLY: framed dish photograph + `98% Match` badge, `23px` rounded title, one crisp `tabular-nums` metadata row (`4.9 · 6 min walk · Open until 21:30`), and a compact 1-line consensus strip (`Maps · XHS · TikTok · IG · FB`) paired with an understated **`Why 5 apps love it`** toggle.
  - Tapping **`Why 5 apps love it`** smoothly expands per-platform social snippets, signature dish tags, and the editorial pull-quote.
- **Focused Action Bar & `Directions` Popover**:
  - Primary dusty-rose **`Directions`** button opens an anchored floating popover above the button offering 1-tap navigation handoff:
    1. **Open in Google Maps**
    2. **Open in Apple Maps**
    3. **Open in Waze**
    4. **Copy Coordinates** (`tabular-nums` lat/lng)
  - Paired on the same unclipped row with **`Date Invite`** and compact icon buttons for **Save** (heart) and **Passport Stamp** (award).

### 11.5 High-Contrast `Starlit Lavender` Dark-Mode Cartography
To ensure evening browsing in **Starlit Lavender** (`[data-theme="lavender"]`) feels plush and legible rather than muddy dark gray, MapLibre GL vector layers apply distinct twilight value separation:

| MapLibre Cartography Layer | Updated Hex Token | Contrast & Visual Role |
| :--- | :--- | :--- |
| Land & Base Canvas | `#251D36` | Deep velvety plum foundation |
| Major Arterial Roads | `#3D3154` | Clearly delineated illuminated avenues |
| Minor Neighborhood Streets | `#312645` | Subtle residential grid hierarchy |
| Waterways & Meguro Canal | `#283A5E` | Cool moonlit indigo-slate water separation |
| Botanical Parks & Gardens | `#273D40` | Deep nocturnal seafoam-pine greenery |
| Street & Neighborhood Labels | `#EAE0F5` | Crisp lavender-ivory typography (`> 8.5:1` contrast) |
| Active Pins & Couple Path | `#F29CB4` | Glowing rose-quartz foreground focal points |
