---
name: PulseAI — Warm Retro Print & Analog Newsroom
description: Aged newsprint editorial interface for AI-only news discovery, direct source linking, and technical briefings.
colors:
  vermilion-press: "#C84B24"
  vermilion-deep: "#AD3D1B"
  slate-indigo: "#2B5B84"
  sage-ink: "#2D6A4F"
  ochre-amber: "#9A6316"
  crimson-ink: "#9E2A2B"
  newsprint-paper: "#F4EFE6"
  folio-ivory: "#FBF8F1"
  stone-rail: "#EAE2D3"
  espresso-ink: "#1C1917"
  sepia-muted: "#575049"
  hairline-rule: "#CEC2AD"
  strong-rule: "#292524"
  scrollbar-thumb: "#BBAE97"
typography:
  display:
    fontFamily: "Bitter, Georgia, Cambria, serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Bitter, Georgia, Cambria, serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  label:
    fontFamily: "Courier Prime, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.04em"
  micro:
    fontFamily: "Courier Prime, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.vermilion-press}"
    textColor: "{colors.folio-ivory}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.vermilion-deep}"
  button-secondary:
    backgroundColor: "{colors.stone-rail}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  card-folio:
    backgroundColor: "{colors.folio-ivory}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: PulseAI — Warm Retro Print & Analog Newsroom

## Overview

**Creative North Star: "The Broadsheet Dispatch Desk"**

PulseAI trades generic dark SaaS chrome for an analog newsroom printed on warm aged newsprint (`#F4EFE6`), elevated ivory folios (`#FBF8F1`), and stone-toned archival rails (`#EAE2D3`). Espresso charcoal ink (`#1C1917`) pairs with vermilion press accents (`#C84B24`) so primary workflow controls—especially the always-visible **AI News Run Controller** and direct **Read at Source** links—stand out immediately without visual clutter.

The interface follows **Operate** mode discipline: persistent navigation, scannable density, unmistakable interactive states, and zero hidden controls even when data is empty or backend storage falls back to live RSS mode.

**Key Characteristics:**
- Tactile warm print surfaces separated by hairline `#CEC2AD` and ink `#292524` rules rather than blurry glass.
- Editorial slab-serif headlines (`Bitter`) paired with crisp humanist UI sans (`Public Sans`) and typewriter telemetry (`Courier Prime`).
- Always-visible **Run Controller** bar across primary newsroom views.

## Colors

A warm archival neutral base anchored by deep espresso ink, with vermilion reserved for primary actions and sage/ochre/crimson carrying semantic state.

### Primary
- **Vermilion Press** (`#C84B24`): Primary Run Controller actions, "Read at Source" external links, and active sidebar indicators. Hover state shifts to **Vermilion Deep** (`#AD3D1B`).

### Secondary
- **Slate Indigo** (`#2B5B84`): Gemini AI enrichment actions and category reference pills.

### Tertiary
- **Sage Ink** (`#2D6A4F`): AI-only verification badges, healthy RSS feeds, and successful workflow runs.
- **Ochre Amber** (`#9A6316`): Fresh/unanalyzed wire states, partial runs, and live-memory mode indicators.
- **Crimson Ink** (`#9E2A2B`): Feed/API errors and rejected drafts.

### Neutral
- **Newsprint Paper** (`#F4EFE6`): Root canvas background.
- **Folio Ivory** (`#FBF8F1`): Elevated cards, modals, and form controls.
- **Stone Rail** (`#EAE2D3`): Sidebar rail, table headers, and card footer bands.
- **Espresso Ink** (`#1C1917`): Primary headlines and body copy.
- **Sepia Muted** (`#575049`): Supporting metadata, timestamps, and descriptions.
- **Hairline Rule** (`#CEC2AD`) & **Strong Rule** (`#292524`): Structural borders and active deck framing.

**The Press Ink Rule.** Keep body and metadata contrast at >=4.5:1 against cream and ivory grounds; never use low-contrast light gray on `#F4EFE6`.

## Typography

**Display Font:** `Bitter` (with `Georgia, Cambria, serif`)
**Body Font:** `Public Sans` (with `-apple-system, BlinkMacSystemFont, sans-serif`)
**Label/Mono Font:** `Courier Prime` (with `ui-monospace, SFMono-Regular, monospace`)

**Character:** Editorial slab-serif authority for article titles and page mastheads, grounded by neutral UI sans for scanning and monospace for timestamps, scores, and cron schedules.

### Hierarchy
- **Display** (`700`, `1.875rem`, `1.2`): Page mastheads (`AI Engineering Newsroom`, `AI News Wire`).
- **Headline** (`700`, `1.0–1.125rem`, `1.35`): Clickable article headlines and modal headers.
- **Body** (`400`, `0.875rem`, `1.6`): Article summaries, impact notes, and preferences prose.
- **Label** (`700`, `0.75rem`, `1.2`, `+0.04em`): Badges, timestamps, publisher metadata, and table headers.

## Layout

Fixed `16rem` (`256px`) stone archival sidebar on desktop (`lg+`), collapsing into a sticky top bar and slide-over drawer on mobile. Main content sits centered within `max-w-7xl` with `24px` (`space-y-6`) vertical rhythm. News cards render in a 2-column grid on `md+` and stack cleanly to 1 column on narrow viewports.

## Elevation & Depth

Surfaces rely on crisp `1px` borders (`#CEC2AD`) and subtle paper-edge drop ticks (`0 2px 0 #DED4C3` on cards; `0 2px 0 #7F2B11` on primary buttons). Modals elevate over a warm charcoal scrim (`#1C1917/60`) with `1px` `#292524` framing.

**The Single-Elevation Rule.** Declare depth once with a crisp border and light bottom press edge; never stack blurred neon glows or heavy multi-stop drop shadows.

## Shapes

Consistent `8px` (`rounded-lg`) corners for buttons, inputs, and alert strips; `12px` (`rounded-xl`) corners for folio cards and modals; `9999px` (`rounded-full`) pills reserved strictly for status badges and switches.

## Components

### Buttons
- **Shape:** `8px` radius (`rounded-lg`)
- **Primary:** `#C84B24` fill, `#FBF8F1` ink, `#963416` border, `0 2px 0 #7F2B11` press edge.
- **Hover / Focus:** `#AD3D1B` fill; `2px` `#C84B24` focus ring with `#F4EFE6` offset.
- **Secondary / Violet / Ghost:** `#EAE2D3` stone secondary, `#2B5B84` slate-indigo for Gemini actions, transparent hover `#EAE2D3` for ghost controls.

### Cards / Containers
- **Corner Style:** `12px` (`rounded-xl`)
- **Background:** `#FBF8F1` folio ivory with `#EAE2D3/40` footer strip
- **Border:** `1px solid #CEC2AD` (hover `#292524` on interactive cards; `#292524` on the Run Controller deck)
- **Internal Padding:** `20px` (`p-5`)

### Inputs / Fields
- **Style:** `#FBF8F1` fill, `1px solid #C6B9A3`, `8px` radius, `36px` height
- **Focus:** `#C84B24` border + `2px` `#C84B24/25` ring

### Navigation
- **Style:** Stone newsprint rail (`#EAE2D3`) with uppercase `Courier Prime` masthead kicker, active items styled as crisp elevated `#FBF8F1` tabs with `#C84B24` ink and `#292524` border.

### Signature Component: AI News Run Controller
- **Behavior:** Always-visible top control bar across Dashboard, AI News Wire, and Workflow Deck—never hidden behind loading/error states. Pairs **Fetch Latest AI News** and **Enrich with Gemini** buttons with live `AI-ONLY FILTER` and storage mode badges plus inline run telemetry.

## Do's and Don'ts

### Do:
- **Do** keep the Run Controller visible and actionable regardless of empty or failed data queries.
- **Do** make every AI news headline and "Read at Source" action link directly to `canonicalUrl` with `target="_blank" rel="noopener noreferrer"`.
- **Do** preserve high-contrast espresso (`#1C1917`) and sepia (`#575049`) ink across every card, table, and modal.

### Don't:
- **Don't** reintroduce dark-navy (`#090d16`) or neon-purple SaaS surfaces anywhere in the app.
- **Don't** hide fetched AI news behind `analyzedAt != null` gates.
- **Don't** place multiple un-wrapped date inputs in narrow single grid tracks without `min-w-0`.
