# NEXORA MUSIC — Design System (`DESIGN.md`)

> Inspired by **Apple Music** (glassmorphism & dynamic album aura), **Spotify** (content-first contrast), and **Linear** (precision micro-interactions), adapted to the `VoltAgent/awesome-design-md` standard.

## 1. Visual Theme & Atmosphere
- **Dual-Mode Precision:**
  - **Dark Studio (`default`):** Deep Velvet Obsidian (`#07080D` canvas, `#10121B` elevated surfaces, `1px` crisp hairline borders `rgba(255,255,255,0.08)`).
  - **Light Studio (`html.theme-light`):** Crisp Pearl Canvas (`#F4F6FB`), pure white elevated cards (`#FFFFFF`) with soft layered shadows (`0 2px 12px rgba(15,23,42,0.06)`), slate typography (`#0F172A` / `#475569`).
- **Signature Depth:** Hardware-accelerated 3D perspective tilt (`perspective(900px)`), radial cursor-follow spotlight glare, and floating frosted glass (`backdrop-blur-xl`).

## 2. Color Palette & Roles
| Role | Dark Mode | Light Mode |
| :--- | :--- | :--- |
| Canvas Base | `#07080D` | `#F4F6FB` |
| Surface Card | `#10121B` | `#FFFFFF` |
| Surface Elevated | `#161926` | `#EEF2F7` |
| Primary Accent | `#6366F1` (Electric Indigo) | `#4F46E5` (Royal Indigo) |
| Secondary Accent | `#8B5CF6` (Studio Violet) | `#7C3AED` |
| Highlight / Live | `#06B6D4` / `#22D3EE` (Cyan) | `#0284C7` |
| Primary Ink | `#F8FAFC` | `#0F172A` |
| Muted Ink | `#94A3B8` | `#475569` |

## 3. Typography
- **Display / Headings:** `Outfit`, tight tracking (`-0.02em`), balanced wrapping.
- **Body / UI:** `Plus Jakarta Sans`, crisp legibility with tabular numerals (`tabular-nums`) for timestamps, durations, and badges.
- **Mono / Shortcuts:** `JetBrains Mono` for `<kbd>` keys (`Ctrl K`, `?`) and audio timers.

## 4. Motion & Physics (`framer-motion`)
- **Route Transitions:** Smooth vertical glide (`y: 12 → 0`, `opacity: 0 → 1`, `duration: 0.24s`).
- **Sidebar Active Indicator:** Shared `layoutId="sidebar-active-pill"` spring animation (`stiffness: 380, damping: 32`).
- **3D Tilt Cards:** Spring-damped `rotateX / rotateY` (`±7deg`) with soft specular spotlight following cursor.
- **Reduced Motion:** Full compliance with `@media (prefers-reduced-motion: reduce)`.
