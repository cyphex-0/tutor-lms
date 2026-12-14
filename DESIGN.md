---
name: TuitionLMS
description: Calm, high-contrast academic design system for private tuition management, daily study checklists, and timed exams.
colors:
  ink-navy: "#0F2942"
  ink-navy-hover: "#173A5E"
  paper-alabaster: "#F8F9FA"
  surface-white: "#FFFFFF"
  surface-muted: "#EFF2F5"
  ink-primary: "#0F172A"
  ink-secondary: "#334155"
  ink-muted: "#475569"
  academic-blue: "#0369A1"
  academic-blue-tint: "#E0F2FE"
  hairline-border: "#E2E8F0"
  status-success: "#15803D"
  status-warning: "#B45309"
  status-danger: "#B91C1C"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  mono:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
    fontFeature: "tnum"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.ink-navy}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.ink-navy-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "44px"
  card-surface:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
  badge-code:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
---

# Design System: TuitionLMS

## Overview

**Creative North Star: "The Desk & Exam Booklet"**

TuitionLMS is built around the clarity of a well-printed exam booklet on a quiet study desk. Surfaces are calm warm-neutral paper rather than stark neon or tinted SaaS gradients, allowing student checklists, teacher rosters, and timed questions to hold full visual attention without eye fatigue.

The system rejects generic AI-generated SaaS aesthetics: no purple or indigo gradients, no decorative glowing blobs, no low-contrast pastel copy, and no emoji icons. Authority and warmth come from crisp typography, 1px hairline borders, and strict `tabular-nums` alignment for every timer, score, and access code.

**Key Characteristics:**
- High-contrast ink-navy primary actions (`#0F2942`) on warm alabaster paper (`#F8F9FA`).
- Mobile-first 44px minimum touch targets on all interactive controls.
- Monospace `tabular-nums` reserved strictly for codes (`TCH-XXXX`, 8-digit student codes), timers (`45:00`), and numerical scores.
- Hairline 1px borders (`#E2E8F0`) as the primary elevation mechanism, keeping shadows minimal and neutral.

## Colors

One calm neutral paper ramp paired with deep ink-navy for primary actions and academic blue for interactive focus.

### Primary & Accent
- **Ink Navy (`--primary` / `#0F2942`):** Primary CTAs ("Teacher Sign In"), active navigation indicators, and primary brand emphasis. Paired with `#FFFFFF` (`--primary-foreground`) for >11:1 contrast.
- **Academic Blue (`--accent-brand` / `#0369A1`):** Focus rings, active tab indicators, and text links on light surfaces (>5.7:1 contrast).

### Neutral Surfaces & Text
- **Paper Alabaster (`--background` / `#F8F9FA`):** Page canvas for daily study and landing surfaces.
- **Pure Sheet (`--card` / `#FFFFFF`):** Elevated cards, exam question sheets, and login panels.
- **Muted Desk (`--muted` / `#EFF2F5`):** Secondary surfaces, code chips, and inactive tabs.
- **Ink Primary (`--foreground` / `#0F172A`):** Headings, primary body copy, and active data.
- **Ink Secondary (`--secondary-foreground` / `#334155`):** Supporting paragraphs and table descriptions.
- **Ink Muted (`--muted-foreground` / `#475569`):** Captions, timestamps, and metadata (always ≥ 4.5:1 against `#FFFFFF` and `#F8F9FA`).
- **Hairline Border (`--border` / `#E2E8F0`):** 1px structural dividers and card outlines.

### Semantic Status
- **Success (`--success` / `#15803D`):** Completed checklist items, `APPROVED` student links, and passing exam scores.
- **Warning (`--warning` / `#B45309`):** `PENDING` approvals and low-time exam warnings.
- **Destructive (`--destructive` / `#B91C1C`):** Expired attempts, `REJECTED` links, and validation errors.

### Named Rules
**The Zero-Slop Surface Rule.** Never place purple/indigo gradients, radial color blobs, or colored box-shadow glows behind cards or heroes. Use solid `--background` and `--card` surfaces separated by 1px `--border` hairlines.

**The Readable Contrast Rule.** Never use gray-on-gray pastel text below 4.5:1 contrast. Secondary metadata must use `--muted-foreground` (`#475569` in light mode, `#94A3B8` in dark mode).

## Typography

**Heading / Body / Mono Fonts:** `Plus Jakarta Sans` for display and section headings, `Inter` for UI controls and body reading, and `JetBrains Mono` for codes, timers, and tabular metrics.

### Hierarchy
- **Display** (`Plus Jakarta Sans`, 600, 32px mobile / 44px desktop, line-height 1.12, tracking -0.025em): Hero headlines only.
- **Headline** (`Plus Jakarta Sans`, 600, 24px–28px, line-height 1.25, tracking -0.02em): Section headings and portal page titles.
- **Title** (`Plus Jakarta Sans`, 600, 18px, line-height 1.35, tracking -0.01em): Card headers and dialog titles.
- **Body** (`Inter`, 400, 16px, line-height 1.55, measure 60–72ch): Paragraphs, exam questions, and checklist instructions.
- **Label** (`Inter`, 500, 14px, line-height 1.4): Form labels, navigation items, and button text (sentence case, no wide uppercase tracking).
- **Mono / Tabular** (`JetBrains Mono`, 500, 14px, `font-variant-numeric: tabular-nums`): `TCH-XXXX` invite codes, 8-digit student access codes, countdown timers, and score fractions.

## Layout

- **4px Base Grid:** All spacing, padding, gaps, and control heights use multiples of 4px (`4, 8, 12, 16, 20, 24, 32, 48, 64`).
- **Mobile-First Breakpoints:** Designed first for `375px` single-column mobile viewports, scaling cleanly to `640px` (`sm`), `768px` (`md`), `1024px` (`lg`), and `1280px` (`xl`) desktop containers (`max-w-6xl`, `px-4 sm:px-6 lg:px-8`).
- **Touch Target Floor:** All interactive buttons, links, tab triggers, and checklist toggles maintain a minimum `44px` height (`min-h-11`).

## Elevation & Depth

- **Hairline-First Depth:** Cards and preview frames use `1px solid var(--border)` on `--card` (`#FFFFFF`) over `--background` (`#F8F9FA`) instead of heavy drop shadows.
- **Subtle Neutral Shadow:** Only floating overlays (popovers, dialogs, dropdowns) and primary product preview frames use a soft neutral shadow (`0 1px 2px rgba(15, 23, 42, 0.05)` or `0 8px 24px -4px rgba(15, 23, 42, 0.06)`).

## Shapes

- **Controls & Inputs:** `8px` radius (`--radius-md`).
- **Cards & Preview Panels:** `12px` radius (`--radius-lg`).
- **Code Chips & Badges:** `6px` radius (`--radius-sm`).
- **Nested Radius Rule:** Inner elements inside a padded card reduce their radius (`outer - padding`, minimum `6px`) so nested corners stay concentric.

## Components

- **Primary Button ("Teacher Sign In"):** Solid `--primary` (`#0F2942`) with `--primary-foreground` (`#FFFFFF`), `min-h-11` (44px), `px-5`, `8px` radius, subtle hover darkening (`#173A5E`), visible 2px `--ring` on keyboard focus.
- **Secondary Button ("Student Portal"):** Crisp `--card` (`#FFFFFF`) surface with `1px solid var(--border)` and `--foreground` text, `min-h-11` (44px), `px-5`, `8px` radius, hover shifts to `--muted`.
- **Code / Timer Pill:** `--muted` surface with `--border` hairline, `JetBrains Mono`, `tabular-nums`, used for `TCH-XXXX` and `45:00` countdowns.
- **Status Badge:** Soft tinted background with high-contrast semantic ink (`--success`, `--warning`, `--destructive`) and 1px matching border.
- **Icons:** `lucide-react` exclusively at `16px` or `18px` with consistent `1.75` stroke weight. Zero emojis.

## Do's and Don'ts

### Do:
- **Do** use CSS custom properties (`var(--primary)`, `var(--background)`, `var(--border)`) and Tailwind semantic classes (`bg-background`, `text-foreground`, `text-muted-foreground`) instead of hardcoded hex values in components.
- **Do** enforce `min-h-11` (44px) on all buttons, links styled as buttons, and mobile navigation items.
- **Do** apply `tabular-nums` and `font-mono` to every access code, countdown timer, and score readout.
- **Do** verify layouts at both `375px` mobile and `1280px` desktop widths with zero horizontal overflow.

### Don't:
- **Don't** use purple, violet, or indigo gradients, glowing background blobs, or gradient text anywhere in the app.
- **Don't** use emojis as UI icons; use `lucide-react` icons or plain text.
- **Don't** use `transition-all` or bouncy/looping animations on static cards; keep transitions targeted (`transition-colors`, `transition-transform duration-150`).
- **Don't** invent placeholder testimonials, fake user counts, or unverified marketing claims.
