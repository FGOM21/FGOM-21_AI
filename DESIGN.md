---
version: 1.0
name: FGOM21-AI-Design-System
inspired_by:
  - VoltAgent (awesome-design-md/design-md/voltagent)
  - Linear (awesome-design-md/design-md/linear.app)
description: "An ultra-crisp, developer-first AI engineering & creative workspace design system. Built on a deep void-black canvas (#060608) with layered charcoal surfaces (#0f1011, #141516, #18191a), razor-thin hairline borders (#23252a, #34343a), a single restrained electric-emerald accent (#00d992 / #10b981) for primary engineering actions, and a dedicated obsidian-violet-gold creative sub-palette for FGOM21 Image Studio. Fully dual-mode with a high-contrast alabaster Light Mode (#ffffff / #f5f6f7)."

colors:
  # Primary Brand Accent (VoltAgent Electric Emerald)
  primary: "#00d992"
  primary-soft: "#2fd6a1"
  primary-deep: "#10b981"
  on-primary: "#09090b"

  # Creative Studio Accent (Violet & Liquid Gold)
  studio-accent: "#8b5cf6"
  studio-gold: "#f59e0b"

  # Dark Mode Surfaces (Linear Layered Charcoal)
  canvas: "#060608"
  surface-1: "#0f1011"
  surface-2: "#141516"
  surface-3: "#18191a"
  hairline: "#23252a"
  hairline-strong: "#34343a"

  # Dark Mode Typography
  ink: "#f7f8f8"
  ink-muted: "#d0d6e0"
  ink-subtle: "#8a8f98"
  ink-tertiary: "#62666d"

  # Light Mode Surfaces (Crisp Alabaster Paper)
  light-canvas: "#f8fafc"
  light-surface-1: "#ffffff"
  light-surface-2: "#f1f5f9"
  light-hairline: "#e2e8f0"
  light-hairline-strong: "#cbd5e1"
  light-ink: "#0f172a"
  light-ink-muted: "#334155"
  light-ink-subtle: "#64748b"

  # Semantic
  semantic-success: "#10b981"
  semantic-warning: "#f59e0b"
  semantic-danger: "#ef4444"

typography:
  arabic-sans: "IBM Plex Sans Arabic, Cairo, Tajawal, system-ui, sans-serif"
  latin-sans: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
  mono: "JetBrains Mono, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  display-xl:
    fontSize: 56px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -1.6px
  display-lg:
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -1.0px
  headline:
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.5px
  body:
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  caption:
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4

rounded:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 24px
  pill: 9999px
---

# FGOM21 AI — Official `DESIGN.md`

## 1. Visual Philosophy
- **Quiet Precision:** Every pixel serves a functional engineering purpose. No neon soup, no cluttered floating badges, no heavy box-shadows.
- **Layered Elevation via Hairlines:** Hierarchy is created through subtle surface steps (`#060608` -> `#0f1011` -> `#141516` -> `#18191a`) and `1px` hairline borders (`#23252a`), never thick glowing outlines.
- **Single Primary Accent Rule:** Electric Emerald (`#00d992` / `#10b981`) is reserved exclusively for primary CTAs, active indicators, and focus states.
- **Dedicated Creative Stage:** FGOM21 Image Studio maintains its own obsidian + royal-violet + liquid-gold canvas so visual creation feels distinct from the coding workspace.
- **Zero-Database Privacy Aesthetic:** Clean, calm, distraction-free workspace with instant local persistence and zero login banners.

## 2. Component Rules
- **Navigation & Sidebar:** `280px` desktop rail on `#0a0a0c` with `1px solid #23252a` divider, grouped section headers (`11px` bold muted), and crisp active pill state.
- **Cards & Bento Panels:** `#0f1011` fill (`#ffffff` in Light Mode), `1px solid #23252a` border (`#e2e8f0` in Light Mode), smooth `border-color` shift on hover (`#34343a`), `16px–24px` radius.
- **Buttons:**
  - Primary: `#10b981` / `#00d992` fill with high-contrast ink, crisp hover lift, `active:scale-[0.98]`.
  - Secondary / Ghost: `#141516` fill with `1px solid #23252a` border, subtle hover brightening.
- **Prompt Composer:** Floating glass-charcoal container (`#111214` / `backdrop-blur-xl`), `1px solid #23252a`, smooth emerald focus ring (`rgba(0, 217, 146, 0.35)`).
- **Loaders & Motion:** Crisp 12-spoke segmented spinner on entry; `200ms cubic-bezier(0.22, 1, 0.36, 1)` micro-transitions everywhere.
