# Design System — Shree VishwaMangalya Ayurvedic & Panchakarma Clinic

## Product Context

- **What this is:** Professional clinic website for an Ayurvedic & Panchakarma practice in Girgaon, South Mumbai
- **Who it's for:** Health-conscious adults seeking authentic Ayurvedic treatment (chronic pain, arthritis, PCOS, stress, lifestyle diseases)
- **Space/industry:** Healthcare / Traditional Indian Medicine / Wellness
- **Project type:** Service business website with appointment booking, doctor profile, treatment pages, blog, testimonials
- **Live URL:** https://shreevishwamangalyaayurveda.com

## Aesthetic Direction

- **Direction:** Refined Sacred — where clinical authority meets spiritual heritage
- **Decoration level:** Intentional — sacred geometry SVGs, subtle radial gradients (`bg-sacred`), floating decorative elements
- **Mood:** Walking into a space that feels both ancient and immaculately maintained. The confidence of medical expertise wrapped in the warmth of traditional healing
- **What makes this memorable:** The jewel-toned palette (indigo, plum, lotus, gold) on warm ivory. No other Ayurvedic clinic in Mumbai looks like this — they all default to saffron-green-brown. This site says "we take this seriously" through color alone

## Typography

- **Display/Hero:** Playfair Display (400–700) — Classical authority, pairs medical credibility with cultural gravitas. Used for all h1–h5 headings
- **Body:** Poppins (300–700) — Geometric sans-serif with Indian heritage (designed for Indian scripts). Friendly, highly legible at all sizes
- **Devanagari:** Noto Serif Devanagari (400–600) — For Hindi/Sanskrit text elements, shloka quotes, and cultural authenticity markers
- **Code/Data:** Not applicable (no data-heavy interfaces)
- **Loading:** Next.js `next/font/google` with `display: swap` and CSS variables (`--font-playfair`, `--font-poppins`, `--font-noto-devanagari`)
- **Scale:**
  - h1: `text-4xl sm:text-6xl lg:text-7xl` (36/60/72px)
  - h2: `text-3xl sm:text-4xl lg:text-5xl` (30/36/48px)
  - h3: `text-xl sm:text-2xl` (20/24px)
  - Body: `text-base` (16px), line-height 1.6–1.75
  - Small/UI: `text-sm` (14px)

## Color — Logo-Derived Palette

Every color is derived from the clinic's brand identity. Do not introduce new hues.

### Ivory White — Backgrounds

| Token | Hex | Usage |
|-------|-----|-------|
| `ivory-50` | #FFFFFF | Pure white overlays |
| `ivory-100` | #FAF8F2 | Primary page background |
| `ivory-200` | #F2EEE2 | Section alternation, card fills |
| `ivory-300` | #E6DFCC | Borders, dividers on light bg |

### Indigo — Primary Brand (Authority)

| Token | Hex | Usage |
|-------|-----|-------|
| `indigo-700` | #2E3192 | **Primary** — header, footer, buttons, hero overlays |
| `indigo-600` | #33389A | Hover state on secondary surfaces |
| `indigo-500` | #3B40A6 | Links, interactive text |
| `indigo-900` | #1B1D54 | Dark sections, footer background |
| `indigo-950` | #111233 | Deepest overlay, text on gold |
| `indigo-50` | #ECEDF7 | Light tint backgrounds |

### Plum — Sacred Purple (Depth)

| Token | Hex | Usage |
|-------|-----|-------|
| `plum-500` | #6D3FA9 | **Secondary** — gradient endpoints, card accents, section bg |
| `plum-600` | #5A3490 | Hover on secondary buttons |
| `plum-300` | #AF85D9 | Decorative SVG strokes (30% opacity) |
| `plum-800` | #341E51 | Shadow tints in `shadow-soft` and `shadow-card` |

### Lotus Pink — CTA & Energy

| Token | Hex | Usage |
|-------|-----|-------|
| `lotus-500` | #D7268A | **Accent** — CTA highlights, hover icons, attention draws |
| `lotus-600` | #B81E74 | Hover state on accent buttons |
| `lotus-200` | #F197C7 | Text selection highlight (`::selection`) |

### Golden Aura — Premium & Heritage

| Token | Hex | Usage |
|-------|-----|-------|
| `gold-400` | #F4B400 | **Highlight** — accent lines, premium badges, focus rings |
| `gold-300` | #F7C633 | Decorative SVG strokes (30% opacity) |
| `gold-500` | #C99500 | Hover on gold buttons |

### Ink — Text

| Token | Hex | Usage |
|-------|-----|-------|
| `ink` (DEFAULT) | #111827 | Primary body text, headings |
| `ink-soft` | #374151 | Secondary text, descriptions |
| `ink-muted` | #6B7280 | Tertiary text, metadata, timestamps |

### Semantic Colors (derived from palette)

| Purpose | Color | Rationale |
|---------|-------|-----------|
| Success | `plum-500` with check icon | Healing/positive outcome |
| Warning | `gold-400` | Draws attention without alarm |
| Error | `lotus-600` | Strong but on-brand |
| Info | `indigo-500` | Informational, authoritative |

### Gradients

- **Sacred background:** Radial gradients of `plum` (8% opacity), `gold` (8%), `lotus` (6%) — creates ambient warmth
- **Text gradient:** `from-indigo-600 via-plum-500 to-lotus-500` — hero accent text
- **Section gradient:** `from-ivory-100 via-ivory-100 to-ivory-200` — subtle depth between sections

## Spacing

- **Base unit:** 4px (Tailwind default)
- **Density:** Comfortable — generous whitespace befitting a wellness brand
- **Scale:** `gap-2`(8) `gap-4`(16) `gap-6`(24) `gap-8`(32) `gap-12`(48) `gap-16`(64)
- **Section padding:** `py-20 sm:py-24 lg:py-32` (80/96/128px vertical)
- **Container:** `max-w-content` (80rem / 1280px) with `px-4 sm:px-6 lg:px-8`

## Layout

- **Approach:** Grid-disciplined with intentional decorative breaks (floating sacred geometry SVGs)
- **Grid:** Single-column hero, 2–3 column content sections, responsive via Tailwind breakpoints
- **Max content width:** 80rem (1280px)
- **Narrow content:** `max-w-3xl` (48rem) for text-heavy sections (hero copy, blog posts)
- **Border radius:** Pill/full for buttons (`rounded-full`), `xl`(16px) / `2xl`(24px) / `3xl`(32px) for cards

## Motion

- **Approach:** Intentional — meaningful entrance animations, floating decorative elements, smooth state transitions
- **Library:** Framer Motion
- **Easing:** ease-out for entrances, ease-in-out for continuous (float)
- **Durations:**
  - Micro (hover/focus): 200ms (`transition-all duration-200`)
  - Entrance (fade-in): 500ms
  - Float (decorative): 6s / 9s infinite loops
  - Marquee: 15s linear infinite
- **Scroll reveals:** `<Reveal>` component with staggered delays (0.05s increments)
- **Reduced motion:** Fully respected via `@media (prefers-reduced-motion: reduce)` — all animations collapse to 0.01ms

## Shadows

| Token | Value | Usage |
|-------|-------|-------|
| `shadow-soft` | `0 4px 20px -4px rgba(31,22,53,0.10)` | Default card/button resting state |
| `shadow-card` | `0 8px 30px -8px rgba(31,22,53,0.14)` | Elevated cards |
| `shadow-lift` | `0 16px 48px -12px rgba(46,34,114,0.22)` | Hover state elevation |
| `shadow-glow` | Gold border-glow | Premium/highlighted elements |

Shadow colors use plum/indigo tints (not generic gray) — this keeps shadows warm and on-brand.

## Component Patterns

### Buttons

| Variant | Appearance | Usage |
|---------|-----------|-------|
| `primary` | Indigo-700 bg, ivory text | Main actions (Book Appointment) |
| `secondary` | Plum-500 bg, ivory text | Secondary actions |
| `accent` | Lotus-500 bg, ivory text | High-urgency CTAs |
| `gold` | Gold-400 bg, dark text | Premium/special offers |
| `outline` | Indigo border, transparent bg | Tertiary actions |
| `ghost` | No bg, indigo text | Inline/nav actions |

All buttons: `rounded-full`, consistent focus ring (`ring-2 ring-gold-400`), smooth hover with shadow elevation.

### Cards

- Warm shadow tints (plum-based `rgba(31,22,53,...)`)
- `rounded-xl` to `rounded-2xl`
- Hover: elevate shadow from `soft` to `lift`
- Light ivory fill with subtle border

### Sections

- Alternate between `ivory-100` and `ivory-200` backgrounds
- Sacred radial gradient (`bg-sacred`) for hero/featured sections
- Decorative SVG geometry at low opacity (plum-300/30, gold-300/30)

## Accessibility

- **Focus ring:** `ring-2 ring-gold-400 ring-offset-2 ring-offset-ivory-100` on all interactive elements
- **Text contrast:** ink (#111827) on ivory-100 (#FAF8F2) = 15.4:1 ratio (WCAG AAA)
- **Muted text:** ink-muted (#6B7280) on ivory-100 = 4.6:1 (WCAG AA)
- **Reduced motion:** All animations respect `prefers-reduced-motion: reduce`
- **Selection:** `bg-lotus-200 text-ink` for readable text selection
- **Semantic HTML:** Proper heading hierarchy, landmarks, alt text on all images
- **Scrollbar:** Hidden for aesthetic but scroll functionality preserved

## Anti-Patterns — Never Do

| Rule | Why |
|------|-----|
| No colors outside this palette | Logo-derived system; external colors break brand cohesion |
| No emoji as icons | Use Lucide React exclusively (already installed) |
| No generic grays for shadows | Shadows use plum/indigo tints for warmth |
| No gradient buttons as primary pattern | Solid fills with shadow elevation instead |
| No `Inter`, `Roboto`, `Open Sans` | Playfair + Poppins are the system. Period |
| No saffron/green/brown "generic Ayurveda" colors | The indigo-plum-lotus-gold palette IS the differentiation |
| No stock photo herbs/spice aesthetic | Sacred geometry + clean photography instead |
| No layout shift on hover | Use shadow/color transitions only, never scale transforms that shift |

## Icons

- **Library:** Lucide React (`lucide-react` v0.469.0)
- **Sizing:** `w-5 h-5` (20px) for inline, `w-6 h-6` (24px) for feature icons, `w-8 h-8` or larger for hero features
- **Color:** Inherit from parent text color, or specific brand color for decorative use

## Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-06-22 | Initial DESIGN.md created | Formalizing existing logo-derived design system to prevent drift |
| 2026-06-22 | Palette locked to logo colors | Client directive: colors must match original branding, no deviations |
| 2026-06-22 | Playfair + Poppins confirmed | Already in production, pairs clinical authority with approachable readability |
| 2026-06-22 | Sacred geometry as primary decoration | Differentiates from herb/spice stock-photo aesthetic of competitors |
| 2026-06-22 | Pill-shaped buttons | Softer, more approachable than sharp corners for healthcare |
| 2026-06-22 | Warm shadows (plum tints) | Generic gray shadows feel cold; brand-tinted shadows maintain warmth |
