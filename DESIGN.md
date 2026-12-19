---
version: 1
name: tip-split
description: "Tip Split, a tip-pool calculator for COBA bar staff. Colors come from the COBA Supply Order Report sent to Gordon Food Service: near-black page, cool grey cards, one bright green. Layout and type decisions come from the earlier Unslop pass."
source: "COBA Supply Order Report (4 pages, Sep 30 – Dec 9, 2026). Values were sampled from the exported pages, not estimated."

colors:
  canvas: "#0d0e0d"        # sheet page background
  surface: "#151615"       # sheet stat cards
  control: "#232423"       # sheet table row rule, used here as the fill for buttons and inputs
  hairline: "#2a2b2a"      # sheet section and footer rules
  border: "#313231"        # sheet stat card border
  rule-strong: "#424342"   # sheet table header rule
  ink: "#f2f2ee"           # sheet headlines, big figures, row labels
  ink-body: "#c9ccc7"      # sheet intro paragraph
  ink-muted: "#a7aba6"     # sheet labels, dates, footnotes, column heads
  accent: "#00dca0"        # sheet green: bars, section heads, the 74% figure
  accent-edge: "#077355"   # sheet highlighted card border
  accent-tint: "#0c1d17"   # sheet highlighted card fill
  neutral-bar: "#5b605c"   # sheet bars for non-drink categories
  on-light: "#0d0e0d"      # text on the off-white primary button
  warning: "#f0a07a"       # NOT on the sheet: kept from before, used only for rounding/short/over warnings

typography:
  interface: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
  figures: "ui-monospace, SF Mono, Menlo, Roboto Mono, monospace"
  weights: [400, 500, 600]

spacing:
  grid: 4
  scale: [4, 8, 12, 16, 20, 24, 32, 48]

radius:
  control: 10
  card: 16
  dialog: 20
---

# Tip Split design system

## Overview

Tip Split is a phone web app that bar staff open at close to split the tip pool. People use it standing up, in a dark room, often one-handed, so it is dark, high contrast and has large touch targets.

Two sources set the design:

- **Colors** come from the COBA Supply Order Report (the supplies sheet sent to Gordon Food Service). That sheet is near-black with cool grey cards and hairlines, and uses one bright green for what matters (drink spend bars, section heads and the 74% highlight card).
- **Layout, type and details** come from the Unslop pass already done on this app. The main idea is quiet chrome, with the accent reserved for the answer people came for, plus a payout list styled as a printed tip-out slip.

The COBA logo is not used anywhere in the app, and neither is the sheet's watermark.

## Colors

### Brand & Accent

| Token | Hex | From the sheet | Used in the app for |
|---|---|---|---|
| accent | `#00dca0` | Drink bars, section headings, the "74%" figure | The two big results (each bartender, each barback), the selected Split by option, "Splits evenly" |
| accent-edge | `#077355` | Border of the highlighted "74%" card and the pricing request box | Border of the selected Split by option |
| accent-tint | `#0c1d17` | Fill of the highlighted "74%" card | Fill of the selected Split by option |

The accent covers only a few percent of the screen. Buttons, labels and per-person amounts never use it.

### Surface

| Token | Hex | From the sheet | Used for |
|---|---|---|---|
| canvas | `#0d0e0d` | Page background | Page, inset count boxes, browser theme color, manifest |
| surface | `#151615` | Stat cards | Cards, tip-out slip, share dialog |
| control | `#232423` | Table row rules | Fill of buttons, inputs, segmented options |
| hairline | `#2a2b2a` | Section and footer rules | Dividers inside cards |
| border | `#313231` | Stat card border | Card, button and input borders |
| rule-strong | `#424342` | Table header rule | Dotted leaders and dashed rules on the tip-out slip |

### Text

| Token | Hex | From the sheet | Used for |
|---|---|---|---|
| ink | `#f2f2ee` | Headlines, big figures, row labels | Headings, entered values, amounts, primary button fill |
| ink-body | `#c9ccc7` | Intro paragraph | Secondary labels, result labels |
| ink-muted | `#a7aba6` | Dates, footnotes, stat captions, column heads | Help text, captions, placeholders, slip notes |

### Semantic

- Positive is the accent green `#00dca0` ("Splits evenly").
- Warning is `#f0a07a`. The sheet has no warning color, so this one is kept from the earlier version of the app and used only for rounding, short or over messages, and fixed-amount errors.

## Typography

### Font Family

- Interface: the phone's system font (`system-ui`). The app has to work offline from the Home Screen, so it loads no web fonts.
- Figures on the slip and in the detail rows: the system monospace font, which gives a till-receipt feel.

### Note on the sheet's type

The supplies sheet uses a condensed, distressed all-caps display face for headlines, all-caps wide-tracked green labels ("PREPARED FOR SUPPLIER PROPOSALS") and a grotesque for body text. The app intentionally keeps the Unslop decisions: sentence case, no wide-tracked labels and no display face, so it stays readable at a glance on a phone. Only the sheet's colors carry over.

### Hierarchy

| Use | Size | Weight |
|---|---|---|
| Result figures | 48px (40px on small phones) | 600, tabular, -0.02em |
| Pool amount | 44px | 600, tabular |
| Count boxes | 30px | 600, tabular |
| App title | 22px | 600 |
| Card headings | 18–20px | 600 |
| Body, buttons | 16–17px | 400–600 |
| Help, captions | 13–15px | 400 |

### Principles

- Hierarchy comes from size and color, not heavy weights. Nothing goes above 600.
- No uppercase tracked labels and no negative tracking below 40px.
- All money uses one format (`$1,200.00`) with tabular figures.

## Layout

### Spacing System

Everything sits on a 4px grid: 4, 8, 12, 16, 20, 24, 32, 48.

- Page padding 16px (12px under 380px wide).
- Card padding 16px, 12px between cards.
- 8px between related controls, 12–16px between groups inside a card.

### Grid & Container

Single column, max 520px wide, centered. The order of sections is fixed: pool, staff and split rule, results, each person, tip-out slip, actions, install tip, footer.

## Elevation & Depth

Depth comes from surface steps (canvas → surface → control) and hairlines, not shadows. Buttons carry only a faint top highlight, `inset 0 1px 0 rgba(255,255,255,0.06)`.

## Shapes

### Border Radius Scale

| Element | Radius |
|---|---|
| Buttons, inputs, count boxes, options, toast | 10px |
| Cards | 16px |
| Share dialog | 20px |
| Tip-out slip | 0, with a torn-paper edge mask top and bottom |

## Components

### Buttons

- Primary: off-white `#f2f2ee` fill with dark `#0d0e0d` text ("Send payout list").
- Secondary: control fill `#232423` with a `#313231` border and ink text.
- Press feedback: scale to 0.97–0.98. Hover and press change color only.

### Inputs & Forms

- Money boxes fill from the cents up, like a cash register (1 2 0 0 5 0 → $1,200.50).
- Inputs: control fill, border `#313231`, focus border `#a7aba6`.

### Segmented control (Split by)

Two equal options. The selected one copies the sheet's highlighted card: fill `#0c1d17`, border `#077355`, text `#00dca0`.

### Tip-out slip

Surface fill, monospace text, a dotted `#424342` leader from each name to its amount, dashed `#424342` rules, and a torn-paper edge.

## Do's and Don'ts

- Do keep the green for the answer: the two results and the selected mode.
- Do keep the off-white primary button. A green button would compete with the results.
- Don't use the COBA logo, the pyramid mark or the sheet's watermark.
- Don't add colors that aren't in this file. The warning color is the only one not taken from the sheet.
- Don't copy the sheet's all-caps display type into the app.

## Responsive Behavior

- Built for phones first, 320–430px wide. Under 380px, controls and figures shrink one step.
- Touch targets are at least 44px.
- Respects safe-area insets, so it works full screen from the Home Screen.

## Known Gaps

- The sheet's display and body typefaces aren't identified by name, and the app deliberately doesn't use them.
- The warning color isn't from the sheet.
