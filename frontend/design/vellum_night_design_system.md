---
name: "Vellum Night — Dark Forest Intelligence"
description: "Dark-mode editorial research design system using deep forest-slate surfaces and muted botanical sage accents."
---

## Overview

Vellum Night adapts the Vellum Editorial Intelligence system for low-light analytical reading and extended research sessions. It replaces warm archival paper with deep forest-charcoal surfaces (`#101714`, `#141D18`, `#1B2720`, `#23332B`), crisp botanical sage (`#79A98A`) for verified actions, and high-legibility mist-white typography (`#E6EDE7`) bounded by subtle forest borders (`#2B3930`).

### Do's and Don'ts
- **Do** preserve the exact surface hierarchy: `#101714` main canvas, `#141D18` sidebar, `#1B2720` cards, and `#23332B` elevated surfaces.
- **Do** pair `#79A98A` primary accent fills with `#101714` (`on-primary`) text to maintain crisp WCAG AA contrast.
- **Don't** use pure `#000000` backgrounds, neon glows, purple gradients, or `backdrop-blur` glassmorphism.

## Colors

Dark forest-slate tonal hierarchy paired with botanical sage (`#79A98A`) and restrained semantic verification tones.

```yaml
colors:
  primary: "#79A98A"
  on-primary: "#101714"
  primary-container: "#1F382B"
  on-primary-container: "#B8E6C7"
  secondary: "#79A98A"
  on-secondary: "#101714"
  secondary-container: "#23332B"
  on-secondary-container: "#E6EDE7"
  surface: "#101714"
  on-surface: "#E6EDE7"
  on-surface-variant: "#9BAAA0"
  surface-container-lowest: "#1B2720"
  surface-container-low: "#141D18"
  surface-container: "#23332B"
  surface-container-high: "#2B3930"
  outline: "#5D6F63"
  outline-variant: "#2B3930"
  success: "#79A98A"
  on-success: "#101714"
  success-container: "#1A3326"
  on-success-container: "#B8E6C7"
  warning: "#E6A15C"
  on-warning: "#101714"
  warning-container: "#362412"
  on-warning-container: "#F7CFA3"
  error: "#EF7B7B"
  on-error: "#101714"
  error-container: "#3B1A1A"
  on-error-container: "#FAD1D1"
```

## Typography

Identical editorial type hierarchy: **Crimson Pro** for display and report titles, **Commissioner** for UI controls and long-form reading, and **Spline Sans Mono** for source IDs, timestamps, and critic scores.

```yaml
typography:
  display-lg:
    fontFamily: "Crimson Pro"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 50px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Crimson Pro"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Crimson Pro"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Crimson Pro"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 14px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop-first application shell built on an 8px spacing rhythm, matching the light-mode Vellum layout verbatim.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Tonal layering across `#101714` (canvas), `#141D18` (sidebar), `#1B2720` (cards), and `#23332B` (elevated surfaces), defined by crisp 1px `#2B3930` borders.

## Shapes

Architectural, restrained corner radii matching the primary Vellum system.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Crisp, understated transitions (`100ms` state changes, `220ms` drawer entry).

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Analytical, transparent, and calm. Identical terminology and formatting to Vellum Editorial Intelligence.
