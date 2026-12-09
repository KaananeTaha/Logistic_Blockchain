---
name: Traçabilité logistique
description: A Carbon-style control tower for a cold-chain ledger, where the tolerated temperature band is the one recurring mark.
colors:
  shell: "oklch(0.215 0.026 240)"
  shell-raised: "oklch(0.275 0.03 240)"
  shell-selected: "oklch(0.335 0.034 240)"
  shell-line: "oklch(0.34 0.026 240)"
  shell-text: "oklch(0.955 0.006 230)"
  shell-muted: "oklch(0.78 0.016 232)"
  shell-accent: "oklch(0.82 0.1 222)"
  frost-ground: "oklch(0.968 0.007 230)"
  layer: "oklch(1 0 0)"
  layer-2: "oklch(0.955 0.008 230)"
  field: "oklch(0.958 0.007 230)"
  hover: "oklch(0.935 0.011 230)"
  hairline: "oklch(0.895 0.01 230)"
  rule-strong: "oklch(0.56 0.016 236)"
  ink: "oklch(0.22 0.02 242)"
  ink-2: "oklch(0.45 0.02 240)"
  placeholder: "oklch(0.5 0.015 238)"
  glacier-action: "oklch(0.5 0.13 246)"
  glacier-action-hover: "oklch(0.44 0.13 249)"
  glacier-action-active: "oklch(0.38 0.12 252)"
  glacier-text: "oklch(0.43 0.12 248)"
  glacier-tint: "oklch(0.95 0.028 236)"
  glacier-line: "oklch(0.8 0.06 236)"
  on-accent: "oklch(1 0 0)"
  cold-band: "oklch(0.6 0.11 224)"
  cold-text: "oklch(0.45 0.1 230)"
  band-fill: "oklch(0.72 0.09 222 / 0.26)"
  ok: "oklch(0.48 0.12 152)"
  ok-tint: "oklch(0.955 0.04 152)"
  ok-line: "oklch(0.8 0.08 152)"
  warn: "oklch(0.5 0.11 62)"
  warn-tint: "oklch(0.96 0.05 85)"
  warn-line: "oklch(0.82 0.1 78)"
  breach: "oklch(0.52 0.19 27)"
  breach-hover: "oklch(0.45 0.18 27)"
  breach-tint: "oklch(0.96 0.025 25)"
  breach-line: "oklch(0.82 0.08 25)"
  disabled-bg: "oklch(0.92 0.006 230)"
  disabled-text: "oklch(0.6 0.01 235)"
  ink-button: "oklch(0.32 0.025 240)"
  ink-button-hover: "oklch(0.27 0.025 240)"
  shell-signal-ok: "oklch(0.78 0.15 152)"
  shell-signal-warn: "oklch(0.82 0.13 80)"
  shell-signal-breach: "oklch(0.7 0.18 25)"
  shell-breach-text: "oklch(0.8 0.13 25)"
  shell-alert-count: "oklch(0.72 0.16 25)"
  shell-alert-count-text: "oklch(0.18 0.03 25)"
  shell-icon-ok: "oklch(0.78 0.13 152)"
  shell-icon-warn: "oklch(0.84 0.12 80)"
  shell-icon-breach: "oklch(0.74 0.15 25)"
  backdrop: "oklch(0.18 0.02 240 / 0.55)"
  black: "#000"
typography:
  display:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.005em"
  display-compact:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
  lead:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  headline:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  title:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.011em"
  body-small:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.01em"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    letterSpacing: "0em"
  mono-small:
    fontFamily: "IBM Plex Mono, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.5
  figure:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.005em"
  count-micro:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1
  verdict-public-compact:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  sm: "2px"
  md: "4px"
  count: "10px"
  tab-count: "9px"
  seal: "14px"
  pill: "12px"
  chip: "16px"
  round: "50%"
  key-diamond: "1px"
  print-label: "2mm"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.glacier-action}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.glacier-action-hover}"
  button-primary-active:
    backgroundColor: "{colors.glacier-action-active}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.glacier-text}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.breach}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "40px"
  button-danger-hover:
    backgroundColor: "{colors.breach-hover}"
  button-small:
    padding: "0 12px"
    height: "32px"
  input-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
    height: "40px"
  input-field-hover:
    backgroundColor: "{colors.hover}"
  chip:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.chip}"
    padding: "0 14px"
    height: "32px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.layer}"
  badge-info:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.glacier-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "1px 10px 1px 8px"
    height: "22px"
  badge-ok:
    backgroundColor: "{colors.ok-tint}"
    textColor: "{colors.ok}"
  badge-warn:
    backgroundColor: "{colors.warn-tint}"
    textColor: "{colors.warn}"
  badge-bad:
    backgroundColor: "{colors.breach-tint}"
    textColor: "{colors.breach}"
  badge-neutral:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
  tile:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "24px"
  nav-item:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-muted}"
    typography: "{typography.body}"
    padding: "0 16px"
    height: "40px"
  nav-item-hover:
    backgroundColor: "{colors.shell-raised}"
    textColor: "{colors.shell-text}"
  nav-item-active:
    backgroundColor: "{colors.shell-selected}"
    textColor: "{colors.shell-text}"
  shell-header:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-text}"
    height: "48px"
  nav-count:
    backgroundColor: "{colors.shell-accent}"
    textColor: "{colors.shell}"
    typography: "{typography.label}"
    rounded: "{rounded.count}"
    height: "20px"
  nav-count-alert:
    backgroundColor: "{colors.shell-alert-count}"
    textColor: "{colors.shell-alert-count-text}"
  kpi-strip:
    backgroundColor: "{colors.hairline}"
    rounded: "{rounded.md}"
  kpi:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    typography: "{typography.figure}"
    padding: "16px 20px"
  kpi-button-hover:
    backgroundColor: "{colors.hover}"
  kpi-bad:
    textColor: "{colors.breach}"
  kpi-warn:
    textColor: "{colors.warn}"
  kpi-ok:
    textColor: "{colors.ok}"
  step-node:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.round}"
    size: "32px"
  step-node-done:
    backgroundColor: "{colors.cold-band}"
    textColor: "{colors.layer}"
  step-node-current:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.glacier-text}"
  step-node-delivered:
    backgroundColor: "{colors.ok}"
    textColor: "{colors.layer}"
  step-node-bad:
    backgroundColor: "{colors.breach}"
    textColor: "{colors.layer}"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    padding: "0 16px"
    height: "44px"
  tab-selected:
    textColor: "{colors.ink}"
  tab-count:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.tab-count}"
    padding: "0 6px"
    height: "18px"
  verdict-line-bad:
    backgroundColor: "{colors.breach-tint}"
    textColor: "{colors.breach}"
    typography: "{typography.headline}"
    rounded: "{rounded.md}"
    padding: "16px 20px"
  verdict-line-ok:
    backgroundColor: "{colors.ok-tint}"
    textColor: "{colors.ok}"
  verdict-line-warn:
    backgroundColor: "{colors.warn-tint}"
    textColor: "{colors.warn}"
  verdict-line-info:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.glacier-text}"
  step-choice:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  step-choice-checked:
    backgroundColor: "{colors.glacier-tint}"
  journey-node:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.glacier-text}"
    rounded: "{rounded.round}"
    size: "32px"
  journey-gap:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 6px"
  inbox-tier-head:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    padding: "10px 16px"
  inbox-item:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    padding: "12px 16px"
  bell-menu:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-text}"
    width: "400px"
  note:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-text}"
    typography: "{typography.body-small}"
    padding: "10px 16px 10px 20px"
  note-hover:
    backgroundColor: "{colors.shell-raised}"
  bell-count:
    backgroundColor: "{colors.shell-alert-count}"
    textColor: "{colors.shell-alert-count-text}"
    typography: "{typography.count-micro}"
    rounded: "{rounded.count}"
    height: "16px"
  link-button:
    backgroundColor: "transparent"
    textColor: "{colors.glacier-text}"
    typography: "{typography.body}"
  coulisses-rail:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-text}"
    width: "320px"
  rail-section:
    padding: "16px"
  rail-block-row:
    textColor: "{colors.shell-text}"
    typography: "{typography.body-small}"
    rounded: "{rounded.sm}"
    padding: "6px 8px"
  rail-block-row-mine:
    backgroundColor: "{colors.shell-raised}"
  raw-data:
    backgroundColor: "{colors.shell-raised}"
    textColor: "{colors.shell-text}"
    typography: "{typography.mono-small}"
    rounded: "{rounded.sm}"
    padding: "8px"
  segmented:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.body-small}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "32px"
  segmented-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.layer}"
  ledger-head:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.ink}"
    padding: "10px 16px"
  ledger-row:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 16px"
  ledger-row-hover:
    backgroundColor: "{colors.hover}"
  ledger-row-selected:
    backgroundColor: "{colors.glacier-tint}"
  block-tile:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 10px 10px"
  block-tile-current:
    backgroundColor: "{colors.layer}"
  block-hash-linked:
    textColor: "{colors.cold-text}"
  sim-block:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  sim-block-changed:
    backgroundColor: "{colors.layer}"
  sim-block-relinked:
    backgroundColor: "{colors.layer}"
  quorum-cell:
    backgroundColor: "{colors.layer-2}"
    rounded: "{rounded.sm}"
    height: "24px"
  quorum-cell-on:
    backgroundColor: "{colors.ok}"
  quorum-cell-on-warn:
    backgroundColor: "{colors.warn}"
  quorum-cell-missing-bad:
    backgroundColor: "{colors.breach-tint}"
  freshness:
    textColor: "{colors.ink-2}"
    typography: "{typography.body-small}"
  skeleton-line:
    backgroundColor: "{colors.layer-2}"
    rounded: "{rounded.sm}"
    height: "12px"
  public-verdict:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    padding: "16px 0"
  public-verdict-compact:
    typography: "{typography.verdict-public-compact}"
    padding: "12px 0"
  public-verdict-ok:
    textColor: "{colors.ok}"
  public-verdict-warn:
    textColor: "{colors.warn}"
  public-verdict-bad:
    textColor: "{colors.breach}"
  public-verdict-info:
    textColor: "{colors.glacier-text}"
  seal-row:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  seal-row-bad:
    backgroundColor: "{colors.breach-tint}"
  seal-ring:
    textColor: "{colors.glacier-action}"
    rounded: "{rounded.round}"
    size: "24px"
  timetable-head:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    padding: "6px 8px"
  timetable-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 8px"
  timetable-row-alert:
    backgroundColor: "{colors.breach-tint}"
    textColor: "{colors.breach}"
  timetable-row-late:
    backgroundColor: "{colors.warn-tint}"
    textColor: "{colors.warn}"
  block-cell:
    backgroundColor: "transparent"
    textColor: "{colors.glacier-text}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "44px"
  block-cell-open:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.glacier-action-active}"
  block-proof:
    backgroundColor: "{colors.layer}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  term-button:
    backgroundColor: "transparent"
    textColor: "{colors.glacier-text}"
    rounded: "{rounded.round}"
    size: "18px"
  term-button-hover:
    backgroundColor: "{colors.glacier-tint}"
    textColor: "{colors.glacier-action-hover}"
  term-popover:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-text}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
    width: "320px"
  glossary-item:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    padding: "14px 0"
---

# Design System: Traçabilité logistique

## Overview

**Creative North Star: "The Cold-Room Control Tower"**

A Carbon-style product shell in which the tolerated temperature range is the one recurring mark. A deep cold-room ink shell (a 48 px header and a 256 px side nav) frames a frost-tinted ground; white tiles sit on it with 1 px hairlines and a 4 px radius. The surface is dense, tabular and calm: people pick their work from the side nav and act in standard tables and forms. Nothing is decorative; every colour outside the shell either marks an action (glacier blue) or reports a state.

The product's own signature is the tolerance band: a glacier-blue segment placed on a fixed −25 to +25 °C track, with a tick at 0 °C, ringed in red when the cold chain broke, and always followed by a category word (« Surgelé », « Réfrigéré », « Ambiant », « Plage large »). The same band shows up as the gauge in lot rows, the shaded band in the temperature chart, and the indeterminate wait bar. It is the one mark this world owns; it is what keeps the Carbon vocabulary from reading as a stock admin template.

The visual references are IBM Food Trust and TradeLens (dark Carbon header and side nav, light content, Carbon Icons, IBM Plex), taken without their branding: no IBM logo or name anywhere. The UI is French only; the app title is « Traçabilité logistique » and the public page is « Suivi du lot ». The four role names (Fournisseur, Transporteur, Gestionnaire, Destinataire) are fixed and appear verbatim on role badges and tiles.

**Key Characteristics:**
- Dark ink shell (header, side nav, account menu, toast) identical in both themes; light frost content in light mode, deep blue-grey content in dark mode.
- Flat white tiles with 1 px hairlines; shadows only on overlays.
- Carbon-style controls: filled fields with a bottom rule, near-square 2 px buttons, pill status tags with Carbon icons.
- Glacier blue is the only action colour; green, amber and red are reserved for state.
- The tolerance band on a fixed track is the signature mark, reused across gauge, chart and wait bar.
- IBM Plex Sans throughout, Plex Mono only for hashes, addresses and invite codes.
- Every lot opens one dossier: a key-figure strip, a milestone stepper, Carbon line tabs, and a time-aligned chart in which the glacier band stays glacier and a breach is drawn outside it.
- The chain is shown at work, never as a log dump: an ink « Coulisses » rail that follows a signature live through five steps, a heartbeat strip of the chain on a piecewise time scale, a ledger written as French sentences, linked block tiles, and a network map with a quorum gauge. Raw values appear only in « Vue blockchain », and always with their translation.
- The public « Suivi du lot » page is a signed timetable: the verdict set between two hairlines, a glacier seal row, then one row per inscription (Heure · Étape · Bloc) whose block cell opens its proof in place. The proof sits on each line, not in a drawer at the bottom.
- Domain words explain themselves where they are read: a word followed by an 18px glacier « ? » opens one shared ink popover with its definition, and the in-app « Glossaire » page collects every definition.

## Colors

A cool blue-grey family (hue 222–252) authored in OKLCH, with three state hues kept apart from the action blue. Every value has a dark-theme counterpart under `prefers-color-scheme: dark` (see the sidecar); the shell tokens stay ink in both.

### Primary
- **Glacier Action** (`glacier-action`): primary buttons, focus outlines, checked tile rings, the selected radio dot, `accent-color` for native controls. Hover and active step darker (`glacier-action-hover`, `glacier-action-active`).
- **Glacier Text** (`glacier-text`): links, ghost buttons, « info » badge text. Slightly darker than the action fill so text passes contrast on white.
- **Glacier Tint / Glacier Line** (`glacier-tint`, `glacier-line`): background and border of info callouts, the actor bar on the public page, info attention rows, selected choice tiles. Phase 4 adds: the public seal row (tint), an opened block cell and the hover of a « ? » term button (tint), the border of an opened block proof (line), and the fading highlight of a deep-linked glossary entry (tint).
- **Shell Accent** (`shell-accent`): the light glacier used inside the dark shell: the brand mark, the active nav icon, count bubbles, the shell avatar.

### Secondary
- **Cold Band** (`cold-band`): the tolerance band itself: the gauge segment, the chart line and points, the chart band edge, the wait-bar runner, timeline dots for ordinary events. In the block panel the same glacier marks a proven link: the 2px underline of a linked hash half (text in `cold-text`) and the 1.5px elbow connectors with their arrowheads. **Band Fill** (`band-fill`) is the translucent area of the tolerated range in the chart. **Cold Text** (`cold-text`) colours the range category word.

### Tertiary (state)
- **Compliant Green** (`ok`, `ok-tint`, `ok-line`): delivered, « Conforme », successful signed actions, the seal.
- **At-Risk Amber** (`warn`, `warn-tint`, `warn-line`): deadline passed but not yet recorded late, warnings, rule changes on the timeline, threshold-step lines in the chart.
- **Breach Red** (`breach`, `breach-tint`, `breach-line`, `breach-hover`): cold-chain breach, « En retard », « Litige », faults, and destructive buttons. Nothing else.
- **Shell Signals** (`shell-signal-ok`, `shell-signal-warn`, `shell-signal-breach`, `shell-breach-text`): the same three states, lightened to read on the ink shell. They colour the 8px network status dot in the header (green connected, amber connecting, red down) and the « hors ligne » state word. Fixed in both themes, because the shell is. Since phase 4 the stylesheet names the shared shell signals as custom properties, defined once in `:root` and never overridden in dark: `--shell-ok` is `shell-signal-ok`, `--shell-warn` is `shell-icon-warn`, `--shell-bad` is `shell-alert-count` and `--shell-on-bad` is `shell-alert-count-text`. They feed the online dot, the side-nav and bell alert counts, the warn icon of a notification, and the « Coulisses » rail, which re-maps its `--ok`, `--warn` and `--bad` to them so pipeline checks and refusals read on ink.
- **Shell Icons** (`shell-icon-ok`, `shell-icon-warn`, `shell-icon-breach`): state colours for the 18px icons of notifications in the bell popover and for the toast's alert icon. They equal the dark-theme `ok`, `warn` and `breach`, held fixed because the shell is ink in both themes.
- **Shell Alert Count** (`shell-alert-count` on `shell-alert-count-text`): the red count bubble for alerts in the side nav and the unread count on the bell; the dark text keeps it legible on a light-red disc.

### Neutral
- **Cold-Room Ink** (`shell`, `shell-raised`, `shell-selected`, `shell-line`, `shell-text`, `shell-muted`): the header, side nav, account menu and toast. Raised is hover; selected is the current nav item.
- **Frost Ground** (`frost-ground`): the page background behind tiles.
- **Layer / Layer 2** (`layer`, `layer-2`): tile surface; table headers, outcome panels, block cards and secondary rows.
- **Field** (`field`): filled input background. **Hover** (`hover`): row, field and quiet-button hover.
- **Hairline** (`hairline`): tile borders, table rules, dividers. **Rule Strong** (`rule-strong`): field bottom rules, secondary button and chip outlines, neutral badge ring.
- **Ink / Ink 2 / Placeholder** (`ink`, `ink-2`, `placeholder`): body text, secondary text and labels, placeholder text.
- **Disabled** (`disabled-bg`, `disabled-text`): disabled fields and buttons.
- **Ink Button** (`ink-button`, `ink-button-hover`): the dark secondary half of a dialog's two-button footer.
- **Backdrop** (`backdrop`): the translucent ink behind an open dialog.
- **Black** (`black`): only the QR scanner's video well (before the camera starts) and the printed lot label's ink and frame. Never on screen content otherwise.

### Named Rules
**The State Is Not Decoration Rule.** Green, amber and red appear only when they report a state. Blue in progress, green delivered or compliant, amber at risk, red only for a breach, a dispute, a fault or a destructive action; a grey outline for neutral.

**The One Action Blue Rule.** Glacier blue marks what can be clicked or what is selected. A status that is merely "in progress" borrows the tint, never the solid fill.

**The Shell Stays Ink Rule.** The header, side nav, account menu, toast, the « Coulisses » rail and the glossary term popover keep the cold-room ink in both themes. Components inside them re-map `--text`, `--hover`, `--line`, `--accent` and `--layer` to shell tokens rather than introducing new colours.

**The Shell Signal Rule.** On the ink shell (status dot, network state, notification icons, alert counts) state colours come from the fixed shell-signal, shell-icon and shell-alert-count tokens. They never appear on the frost content, and content state colours never appear on the shell.

## Typography

**Display Font:** IBM Plex Sans (with system-ui, -apple-system, Segoe UI, Roboto)
**Body Font:** IBM Plex Sans, self-hosted at 400, 500 and 600 (OFL)
**Label/Mono Font:** IBM Plex Mono, 400 and 500 (with ui-monospace, SF Mono, Menlo, Consolas)

**Character:** One engineered grotesque at three weights carries everything; hierarchy comes from size and weight, never from case or tracking. Mono is a data voice for things a person might copy.

### Hierarchy
- **Display** (600, 28px, 1.3): the page title in every page header and the lot title on the public page; drops to **Display compact** (1.5rem, 24px) under 672px.
- **Lead** (400, 15px / 0.9375rem, 1.5, `ink-2`): the one-line page description under a page title, capped at 72ch. Used nowhere else.
- **Headline** (600, 20px, 1.3): section heads such as « À traiter » and the public « Parcours signé », the verdict banner, the public verdict, the account card. Dialog titles use 20px at 500.
- **Verdict public compact** (600, 18px / 1.125rem, 1.3): the public verdict title on phones (<672px), chosen for that page. The in-app verdict line keeps its own 17px phone size (see Verdict line); the two are separate roles.
- **Title** (600, 16px, 1.5): tile titles (`h2` inside a tile).
- **Body** (400, 14px, 1.5, +0.011em): all running text, table cells, fields and buttons (buttons at 500).
- **Body small** (500, 13px): form labels (in `ink-2`), hints (400), table headers (600), chips, small buttons, legend text.
- **Label** (500, 12px, +0.01em): status badges, fact-list terms, count bubbles (600), the public timetable's column heads (600, `ink-2`) and the date under a timetable time (400, `ink-2`).
- **Mono** (400, 13px, 0em): hashes, addresses, transaction ids; invite codes at 20px/500. Short hashes in block tiles and the raw call in the ledger drop to 12px.
- **Mono small** (400, 11px, 1.5): only the « Données brutes » blocks in the Coulisses rail, wrapped and capped at 220px tall.
- **Figure** (600, 28px, 1.25, −0.005em): the value of a key figure, in tabular numerals; 20px on phones.
- **Count micro** (600, 11px): the 16px corner count bubbles on the icon rail and on the bell.
- **Chart text** (12px, `ink-2`, tabular): every axis and label in the heartbeat strip and the topology map; heartbeat labels above bars at 600, node names at 13px/600.

### Named Rules
**The Sentence-Case Rule.** No uppercase, no tracked-out labels. Labels are sentence-case French at 12–13px.

**The Tabular Numbers Rule.** Tables, fact lists, chart text and counts use `font-variant-numeric: tabular-nums`; temperatures render as « 4 °C » with a non-breaking space.

## Layout

The app is a fixed 48 px header over a two-column grid: a 256 px sticky side nav and a fluid `main` padded 24px 32px. Outside the signed-in app (start-up, setup wizard) the nav and header tools disappear and the content centres at 1120px; the public lot page centres at 1200px with no nav (see « The public page » below).

Content stacks a page header (title, one line of description capped at 72ch, page actions aligned bottom-right) above tiles. Tiles flow in an auto-fit grid (`minmax(min(360px, 100%), 1fr)`, 16px gap) or in a split of 5fr / 7fr from 900px up. The direction contract named a 12-column grid; the build uses these auto-fit and 5/7 grids instead, and that is what is recorded.

Spacing sits on a 4 px grid: 4, 8, 12, 16, 24, 32, 48. Tiles pad 24px (16px on phones); stacked tiles are 16px apart; button groups gap 8px.

**Responsive:**
- **≥1056px:** full side nav with labels and count bubbles.
- **672–1055px:** the nav collapses to a 48 px icon rail; labels become screen-reader only and counts become 16px corner bubbles; the account name hides; data tables reflow to stacked cards.
- **<672px:** the nav becomes a 280px drawer behind the menu button, with the network pill and view switch moved to its footer; every `stack` table becomes label/value cards; toasts move to the top, out of the thumb zone.
- **Coarse pointers:** every button, chip, input and select grows to a 44px minimum.

**The lot dossier.** A lot page stacks a « ← Lots » back link, the page head (title, status pills, reference and route, actions at right), the key-figure strip, the stepper tile, the line tabs, then the open tab panel. In the Résumé panel the dossier grid follows document order in one column below 1100px (what happened, then « Votre action », then the custody chain). From 1100px it is 7fr / 5fr: « Ce qui s'est passé » above the custody chain on the left, « Votre action » alone on the right spanning both rows; when the role has no action, the chain takes the right column. The chart sits below, reached by scrolling or by the Température tab.

**Blockchain pages and the Coulisses rail (phase 3).** In « Vue blockchain » at ≥1056px the « Coulisses » rail docks as a third shell column (`--rail-w` 320px: `256px | 1fr | 320px`), sticky under the header at full viewport height and scrolling on its own; it can be closed, and the choice is kept. Under 1056px, or in « Vue métier », the same rail opens as a drawer from the right (`min(360px, 100vw)`, over the scrim) from the header « Coulisses » toggle or a « Voir en coulisses » link; Échap and the scrim close it and focus returns to the opener. The header toggle drops its label below 1280px and becomes a 48px square. `main` is a size container (`main`), so the blockchain pages respond to the space left by the rail, not to the screen: the Registre ledger is 7fr / 5fr with a sticky block panel when `main` is ≥900px and stacks below that; the Réseau map and quorum split 7fr / 5fr from 720px, divided by a hairline with 24px padding. « Cette machine » and the network journal are two full-width bands under it, each as tall as its content. Both pages carry a freshness line at the right of the page head.

**Role homes.** A home is a page head, an optional key-figure strip, then flush tiles whose head is padded 16px. The supplier's form and its lot list sit in a 5fr / 7fr split from 1200px, stacked below. A table inside a column narrower than 760px reflows to label/value cards through a container query, whatever the screen width. Under 420px the custody chain drops to one column and tab counts hide. On phones the key-figure strip goes to two columns (an odd last cell spans both), page actions on the lot page stack full width with the primary on top, and the stepper becomes a single row of nodes.

**The public page (phase 4).** « Suivi du lot » keeps the 48px ink header (brand « Suivi du lot », then « Lu sur « <machine> » » in the network-pill slot, kept on phones at 12px and hidden only when the back link takes its place) and drops the nav; `main` centres at 1200px. It stacks the lot head (title, supplier → recipient line, one rules line: the gauge and range, then the deadline behind a hairline from 672px), the verdict between hairlines, the actor bar or hint, and the seal row (24px below it, 16px on phones). Then a grid: one column below 900px (24px gap), 7fr / 5fr from 900px (32px gap). Left, « Parcours signé » with the day beside it, the temperature strip (phones and narrow screens only; hidden from 900px, where the full chart is beside it), its summary line, and the timetable. Right, the temperature chart tile and the « Preuve » tile; the public page carries no QR code. On phones the rules line drops the gauge and keeps the range in words then the deadline, and the strip summary drops its minimum.

**The glossary page.** A page head, a search field capped at 420px, then one tile per group of terms; inside a tile, definitions flow in an auto-fit grid (`minmax(min(360px, 100%), 1fr)`, 32px column gap), each entry separated by a hairline above it.

## Elevation & Depth

Flat by default. Depth comes from tone: ink shell above frost ground, white tiles on frost, `layer-2` for headers and nested panels, each separated by a 1 px hairline. Shadow is reserved for things that float over the page.

### Shadow Vocabulary
- **Overlay** (`box-shadow: 0 2px 6px oklch(0.2 0.02 240 / 0.18), 0 12px 32px oklch(0.2 0.02 240 / 0.16)`; dark: `0 2px 6px oklch(0 0 0 / 0.4), 0 12px 32px oklch(0 0 0 / 0.45)`): dialogs, the account menu, the notification popover, the glossary term popover, the toast, and the Coulisses rail when it opens as a drawer. Docked, the rail is flat, separated by a 1px `shell-line` rule.
- **Selection ring** (`box-shadow: inset 0 0 0 1px <accent or breach>`): doubles a selected tile's border to 2px without shifting layout. Also the current block tile (glacier) and the one falsified block in the tamper simulation (breach). This is a stroke, not elevation.
- **Link underline** (`box-shadow: inset 0 -2px 0 <cold-band>` on a hash; `inset 0 -2px 0 <shell-accent>` on the expanded Coulisses header toggle): an underline drawn without moving text. A stroke, not elevation.
- **Emphasis ring** (`box-shadow: inset 0 0 0 1px <accent-line or ok-line>` over a border of the same colour): doubles the border of the « Votre action » tile (glacier line) and of the lot-created tile (green line). Also a stroke.
- **Current-step halo** (`box-shadow: 0 0 0 3px color-mix(in oklch, <accent> 22%, transparent)`): rings the current node in the stepper. A spread ring with no blur, never a shadow.
- **Seal ring** (`box-shadow: inset 0 0 0 2px <accent>`): the 24px circle around the check in the public seal row. A stroke.
- **Tint bleed** (`box-shadow: -12px 0 0 <accent-tint>, 12px 0 0 <accent-tint>`): widens a deep-linked glossary entry's fading tint by 12px each side without moving text. It fades with the tint; never at rest.

### Named Rules
**The Only Overlays Float Rule.** Tiles, tables, callouts and badges never carry a drop shadow. If it is in the page flow, it is flat.

## Shapes

Near-square. Fields and buttons take 2px corners (fields round only the top, sitting on their bottom rule); tiles, callouts, dialogs and choice tiles take 4px. Pills are reserved for small tokens: status badges (12px), filter chips (16px), the seal (14px), count bubbles (10px). Avatars, status dots and timeline nodes are circles. Shell controls (header buttons, nav items, account button) are square-cornered full-height cells.

Every container is outlined by a 1 px hairline rather than a fill change alone. The gauge is the one drawn shape: a 4px rounded track, an 8px-tall band with 1px corners, and a 1px zero tick, 68 × 14px in all.

Phase 2 adds circles and one more pill size, nothing rounder: stepper nodes and journey nodes are 32px circles, custody dots 8px circles, tab counts 18px pills (9px radius). The key-figure strip is one 4px tile whose cells are square and separated by 1px hairline gaps; a clickable cell keeps those square corners. Elapsed-time tags in the journey are 2px-cornered.

Phase 3 adds no new radius. Block tiles, ledger-adjacent proof tiles and simulation blocks are 4px; rail block rows, raw-data wells, the segmented control, quorum cells and skeleton lines are 2px; legend keys, the « mine » marker, freshness dots and topology discs are circles. Two values sit outside the screen scale and are recorded as such: `key-diamond` (1px), the corner of the 10px rotated « mesure hors plage » legend key, and `print-label` (2mm), the printed lot label's frame, which is measured in millimetres for paper.

Drawn shapes in phase 3: heartbeat bars are 3px wide (thinner inside tight bursts, at least 5px apart); a pause is a 48px break of two slanted strokes; connectors are 1.5px orthogonal elbows ending in a 7px filled arrowhead; topology nodes are 22px-radius discs with a 27px self ring and a 31px proposer ring; quorum cells are 24px tall with a 4px gap and a 2px threshold mark that overhangs them by 8px.

Phase 4 adds no new radius either. The seal row and the opened block proof are 4px; the block cell button is 2px; the seal ring (24px) and the « ? » term button (18px) are circles; the term popover is 4px like every overlay. The temperature strip draws the band as an area, the readings as a 1.5px `cold-band` line with 2.5px-radius dots, and an out-of-range reading as an 8px red square rotated 45°, the chart's diamond at strip size.

## Components

### Buttons
Near-square and quiet; the colour is the signal, not the shape.
- **Shape:** gently squared (2px radius), 40px tall, 16px side padding, 14px/500, icon gap 8px.
- **Primary:** glacier fill with white text; hover and active step darker. Transitions are 110ms on the Carbon productive curve (`cubic-bezier(0.2, 0, 0.38, 0.9)`).
- **Secondary:** transparent with a `rule-strong` outline and ink text; hover fills with `hover`.
- **Ghost:** transparent, glacier text, 8px padding; used for inline links-as-buttons. An anchor styled as a ghost button takes the same treatment.
- **Text link button** (`button.link`): a button that reads as a link inside a sentence: no padding, glacier text, 1px underline offset 3px, thickening to 2px on hover.
- **Danger / Danger outline:** breach fill, or a breach-line outline that tints on hover; only for destructive or dispute actions.
- **Small:** 32px tall, 12px padding, 13px. **Icon-only** (copy, close): 28px square, transparent, `ink-2`.
- **Busy:** keeps the primary fill at 85% opacity with a 14px spinner; **disabled** goes to `disabled-bg` / `disabled-text`.

### Chips
- **Style:** filter chips are 32px pills (16px radius) on `layer` with a `rule-strong` outline, 13px/500.
- **State:** pressed chips invert to ink fill with layer-coloured text.

### Status badges
- **Style:** 22px pills (12px radius), 12px/500, a 14px Carbon icon before the label. Created is a neutral grey outline; pickup, customs, storage and transit are glacier tint with the step's own glyph; delivered and « Conforme » are green; « Échéance dépassée » is amber; « Chaîne du froid rompue », « En retard » and « Litige » are red. « Aucune mesure » is neutral: nothing was measured, so nothing is claimed.
- **Role badges** sit on `layer-2` with a hairline ring and carry the exact role name.

### Cards / Containers (tiles)
- **Corner Style:** 4px.
- **Background:** `layer` on `frost-ground`.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px `hairline`.
- **Internal Padding:** 24px (16px on phones). A flush variant drops padding so a toolbar and table run edge to edge; collapsible tiles use a rotated-chevron summary.

### Inputs / Fields
- **Style:** filled `field` background, no side borders, a 1px `rule-strong` bottom rule, 2px top corners, 40px tall, 8px 12px padding. Selects carry a 16px Carbon chevron at right 12px.
- **Focus:** a 2px glacier outline inset by 2px (the same focus ring as every other control).
- **Error / Disabled:** `:user-invalid` swaps the outline to breach red; disabled drops the rule and goes to `disabled-bg`.
- **Labels:** above the field, 13px/500 in `ink-2`, 16px above and 6px below.
- **Live reading feedback:** under a temperature field, a 500-weight line with a 16px icon says whether the value sits inside the lot's tolerated range, in `ok` or `breach`; it is empty until a value is typed.
- **Native radios** take the same focus ring, offset 2px and circular.

### Choice tiles
Radio and account pickers rendered as tiles: 4px radius, hairline border, 12px 16px padding. Checked: glacier border doubled by an inset ring, glacier tint fill, and a 16px ringed dot at the right. The dispute choice turns the same treatment red.

### Callouts, outcomes and the seal
Inline notifications are full-outline boxes (4px radius, 12px 16px) in the tint and line of their state with an 18px icon. The outcome panel after a signed action uses the same state tints at 16px padding. In the app, the seal (a 14px-radius pill outlined in `ok` on `layer`) is the trust marker after a signed action, always in that form. The public page has its own: the seal row (see below), the one other trust marker in the system.

### Navigation
- **Header:** 48px ink bar. From the left: the hexagon mark in shell accent and « Traçabilité logistique » (14px/600), the network pill (status dot, network name, state) behind a shell-line divider, then at right the « Vue métier / Vue blockchain » segmented switch and the avatar menu button. Header cells are full-height squares that lighten to `shell-raised` on hover.
- **Side nav:** 40px rows, 18px Carbon icons, 14px/500 in `shell-muted`. Hover goes to `shell-raised` with `shell-text`; the current page goes to `shell-selected` at 600 with the icon in shell accent and a 3px shell-accent bar on its left edge. On a detail page (a lot dossier) the parent section keeps the bar, the shell text and the accent icon, without the selected fill. Count bubbles (20px, shell accent; red for alerts) sit at the right edge. « Glossaire » is the last item, set apart below a 1px `shell-line` hairline with 8px above and below it.
- **Account menu:** a 320px ink popover under the header with the avatar, name, role and address, then 40px menu rows.
- **Mobile:** rail at medium widths, drawer on phones (see Layout).

### Tolerance band (signature)
The gauge: a 64px track on a fixed −25 to +25 °C scale, a glacier band from the lot's minimum to maximum (at least 4px wide), a 1px tick at 0 °C, then the category word in `cold-text` at 600 and the range in tabular numerals. On a recorded breach the band gains a 2px breach-red stroke and the category word turns red. The scale never changes per lot, so frozen, chilled and ambient lots are comparable at a glance. In the chart the tolerated range is a `band-fill` area with dashed `cold-band` edges, readings are a 2px `cold-band` line, and out-of-range points turn red. The wait bar is the same band: an 8px track with a 32%-wide `cold-band` runner sliding across in 1.6s, frozen in the middle under reduced motion.

### Key-figure strip
One tile split into cells by 1px hairlines: the strip's background is `hairline`, its cells are `layer` with a 1px gap, so the dividers are the ground showing through. Cells auto-fit at 180px minimum, pad 16px 20px (12px on phones), and stack a 13px `ink-2` label, a Figure-size value and a 13px note; the last-reading cell adds the gauge between value and note. State is carried by the value colour (`breach`, `warn`, `ok`) and a 16px state icon leading the label; a neutral figure has neither. No side stripes, no tinted cell fills. On the manager home each cell is a button that filters the list: square, no border, `hover` fill, focus ring inset 2px. A page carries at most one strip in its first viewport; the Température tab's five-figure row (readings, minimum, maximum, mean, out of range) is the same component inside that tab.

### Stepper
Six milestones (Créé, Pris en charge, En douane, En stockage, En transit, Livré) as 32px circular nodes carrying each step's Carbon glyph at 16px, joined by a 2px line, inside a tile padded 20px 24px. Each step shows a 13px/500 label and a 12px time. States: **todo** is a `layer` node with a `rule-strong` ring and grey line; **done** fills the node with `cold-band` and colours the line after it; **current** is a `glacier-tint` node ringed in glacier with the current-step halo and a 600 label; **skipped** is a dashed ring, a struck-through label and « non utilisée »; **done ok** (delivered) fills green; **bad** (dispute) fills red with a red 600 label. On phones it becomes a row of six nodes with the labels kept for screen readers and one centred caption below (« Étape 2 sur 6 · Pris en charge · 18:35 »).

### Line tabs
Carbon line tabs on a 1px hairline: 44px tall, 16px padding (10px on phones), `ink-2` at 400. Hover darkens the text and shows a `rule-strong` underline; the selected tab is ink at 600 with a 2px glacier underline. A tab may carry a count: an 18px `layer-2` pill with a hairline ring, 12px/500. Tabs scroll horizontally without a scrollbar rather than wrap.

### Verdict line
The lot's state in one sentence: a full 1px border in the state's line colour over its tint, 4px radius, 16px 20px padding, a leading icon and a 20px/600 title in the state colour (17px on phones), then body text in ink capped at 68ch. Variants ok, warn, bad and info (glacier). No side bar: the whole box is outlined. This is the in-app verdict; the public page uses the open variant below.

### Public verdict
The same sentence set between two 1px hairlines (top and bottom), with no box, no tint and no radius: 16px vertical padding (12px on phones), a 24px state icon, then the title at Headline size (Verdict public compact, 18px, on phones) in the state colour, the explanation capped at 68ch, and a line led by a bold « Que faire ? ». State lives in the icon and title colour only: ok, warn, bad, info (`glacier-text`).

### Seal row
The public page's trust marker, a link to the « Preuve » tile: a `glacier-tint` row, 4px radius, 10px 12px padding (8px 12px on phones), 14px text. A 24px seal ring (2px glacier inset ring around a 14px Carbon check), then « N inscriptions sur la blockchain, toutes scellées » with the count in bold and a 13px `ink-2` breakdown line under it (« 4 étapes signées · 4 mesures · 1 contrôle automatique »), then « Preuve » with an arrow at right in `glacier-text` 500. Each item of the breakdown joins its number and words with non-breaking spaces, so the line can break only at « · ». Below 672px the breakdown hides and is read instead in the « Preuve » tile, under the key « Inscriptions » right after « Identifiant du lot ». Hover mixes 8% glacier into the tint. When a link between blocks is broken on this machine it turns `breach-tint` with a 20px red unlink icon in place of the ring and says so in words.

### Temperature strip
On the public page below 900px only: a small SVG of the tolerance band (`band-fill` area following the rule in force), the readings as a 1.5px `cold-band` line with 2.5px dots, and out-of-range readings as 8px red diamonds. No axes or labels. A 13px `ink-2` summary line follows in tabular numerals (« 4 mesures · 1 hors plage · max. 12,4 °C · min. … », the out-of-range count in bold red, the minimum hidden on phones) ending in a « Détail et blocs » link to the chart.

### Signed timetable
The public record: a full-width table with three columns, Heure · Étape · Bloc. Column heads are 12px/600 `ink-2` over a `rule-strong` rule; rows are 14px with 10px 8px cells (8px vertical on phones) and hairline rules. The time is 500 in tabular numerals with a 12px date under it when the days differ; the step cell holds a bold title (with a 16px state icon for alerts, delivery, dispute and rule changes), a 13px `ink-2` « role · signer » line and an optional 13px note. Row states: a cold-chain alert row tints every cell `breach-tint` with a red title and time; an overdue row tints `warn-tint` with amber title and time; delivered titles are green, a dispute title red, a rule change carries an amber icon only. A newly arrived inscription flashes the glacier tint once.

### Block cell and block proof
The Bloc column is a right-aligned button in `glacier-text` 500: « #N » in tabular numerals and a 14px Carbon check when the block is sealed (a chevron otherwise), 44px tall, 2px corners, `glacier-tint` on hover. Pressed, it keeps the tint, darkens to `glacier-action-active` and opens a proof row directly under its row (that row's rule goes transparent). The proof is a `layer` box with a 1px `glacier-line` border, 4px radius, 12px 16px padding: a 13px fact list (empreinte with a copy button, sceaux with « Scellé par N validateurs sur M » and an ok, warn or bad icon, chaîne « relié aux blocs voisins par leur empreinte : vérifié », signer, transaction), one column under 600px.

### Glossary term (« ? »)
A domain word followed by an 18px circular button holding the 14px Carbon help icon in `glacier-text`, nudged up 2px, cursor help; hover and pressed fill `glacier-tint` (pressed darkens to `glacier-action-active`). The word and its button never wrap apart. Used in page descriptions, column heads, fact terms and the public page, once per word per place, never as decoration. A 16px static version illustrates the device in the glossary's own description.

### Term popover
One popover per page, shared by every « ? »: an ink panel (`shell`, `shell-line` border, 4px radius, overlay shadow), up to 320px wide (viewport minus 16px), 12px 16px padding, 14px text at 1.45. It holds the term at 600, its one-sentence definition, then, in the app only, a 13px `shell-muted` technical line and a 13px `shell-accent` « Tout le glossaire » link with a Carbon book icon that deep-links to the entry. Placed 6px under its button, centred on it and kept 8px inside the viewport, flipping above only when it would not fit; it follows on scroll and closes on Échap, a click elsewhere or a route change. The public page shows the term and definition only.

### Glossary page
« Glossaire » in the app, reached from the last side-nav item. Each group tile has a 16px/600 group title; each entry is a 16px/600 term over a 14px definition capped at 62ch, padded 14px 0 under a hairline, then a 13px `ink-2` line « En coulisses : … » in both views. The search field filters as one types, ignoring accents; an empty result says what to try in one sentence. Opening `#glossaire/<mot>` scrolls the entry to the centre, colours its term `glacier-text` and fades a glacier tint (with the tint bleed) over 2s after 0.3s.

### Action tile and step choice
« Votre action » is a tile with the emphasis ring in `glacier-line`; it takes focus when reached and scrolls clear of the header. Its form sits under a hairline. The next-step picker is a two-column grid (one on phones) of radio tiles: 4px radius, hairline border, 10px 12px padding, 13px/500 label with a 16px Carbon step glyph and an optional 12px note; checked takes the glacier border, tint and inset ring like other choice tiles. A collapsible « rules » disclosure uses a glacier 500 summary with a small rotated chevron drawn in CSS.

### Custody chain
A vertical 2px hairline thread with an 8px `cold-band` dot per holder, each dot ringed in `layer` to cut the thread. A row is the role badge in a 7.5rem column, then the holder's name at 600 and their period. The holder during a breach gets a red dot with an extra `breach-line` ring and a red badge naming the breach; delivered is a green dot.

### Signed journey
The timeline of signed events: a 32px circular node per event (glacier tint with the event's glyph; ok, warn and bad tints for delivered, rule changes and breaches) joined by a 2px hairline. Each row has a bold title, a small elapsed-time tag since the previous event (12px, `layer-2`, hairline ring, 2px corners) and a « who » line with the actor's role badge.

### Manager inbox (« À traiter »)
A flush tile grouped by severity tier: **Critique** (breach icon in red), **Attention** (amber), **Information** (glacier). Each tier opens with a `layer-2` header row (13px/600, 16px tier icon, count). Items are rows on a 24px / content / action grid: an 18px state icon, a 600 title linking the lot, a 13px muted detail line, and a small secondary action at right (below the text on phones). Hairlines separate rows; an empty inbox shows one calm line.

### Role homes
Each role home opens with its own strip or list. Flush tiles use a padded head (16px 16px 12px) with optional head actions at right; a padded-x line under the head carries a hint. A collapsible bar, opened by a small secondary head action (« Coller un lien »), sits under a hairline inside the tile to find a lot from a pasted link. After the supplier creates a lot, a success tile with the green emphasis ring and a 24px green icon in a 20px title shows the QR at 200px (168px on phones) beside a stacked column of full-width actions.

### Notification popover
The bell is a full-height shell button in the header; unread notifications show as a 16px alert-count bubble in its corner (« 9+ » past nine). It opens a 400px ink popover (full width on phones) that reuses the account menu's shell surface and overlay shadow, with a sticky head (« Notifications » and a shell-accent « Tout marquer comme lu » ghost button). Each note is a 13px row: an 18px icon in `shell-muted` or a shell-icon state colour, the text, and a 12px time. Unread notes carry a 6px shell-accent dot at the left and full-strength text; read notes drop the dot and mute the text. Opening the popover reloads it; closing marks all as seen.

### Temperature chart
The tolerated band is the `band-fill` area with dashed `cold-band` edges, over horizontal 1px hairline gridlines at a round step (1, 2, 5, 10 or 20 °C) whose labels skip values already written at the band edges. The time axis always labels both ends, with 4px `rule-strong` ticks and round ticks between; times show seconds when the span is under ten minutes. On an open lot with an open excursion the axis ends at « maintenant » with a dashed `ink-2` vertical edge. A breach is drawn outside the band, which stays glacier: a light red tint (8%) on the breached side for the excursion's duration, a 2px red line along the crossed band edge, and a 30% red fill between the curve and that edge, clipped to the outside of the band. Out-of-range readings are 10px red diamonds; the peak is labelled in red 600. A one-sentence summary sits above, a legend of inline items below (plage tolérée, mesure hors plage, période hors plage, maintenant), and a « Voir les mesures en tableau » disclosure opens the readings table, out-of-range rows tinted red. The Heure cell never wraps (`nowrap`); a position is written « lat ; lon » with a non-breaking space before « ; », so it may wrap, but only after the semicolon. The table can carry a « Bloc » column (« #N », tabular): the public page shows it, and when it does and the rule never changed, the « Plage en vigueur » column is dropped.

### Lot page head
A 14px/500 glacier back link with a Carbon arrow sits above the title; status and control pills wrap under the title with 4px gaps.

### Toast
A 4px-radius ink bar at bottom right, 440px max, with the overlay shadow; alerts add a red border and icon and stay 12s instead of 5s. On phones it moves to the top under the header.

### Dialogs
540px max, 4px radius, overlay shadow, 20px 24px body, and a Carbon footer of full-width 64px buttons: the secondary half in `ink-button`, the primary half in glacier, labels top-left.

### Coulisses rail (phase 3)
The chain at work, beside the business screen. An ink panel (see Layout for docked and drawer) that re-maps content tokens to shell tokens like the header does. A sticky 48px head carries a 20px shell-accent Carbon « activity » icon, « Coulisses » at 16px/600 and a close button. Sections pad 16px and are split by `shell-line` rules; section titles are 13px/600 in `shell-muted`, sentence case.
- **Votre dernière action:** the action in one 600 line, then a 12px meta line with the state word (« En cours », « Inscrite » in ok, « Non inscrite » in bad) and the signing time. The last action belongs to the account that signed it: another account on the same browser sees the empty line instead.
- **Pipeline:** five steps, always in this order: « Préparée », « Signée par <compte> », « Diffusée au réseau », « Approuvée par N validateur(s) sur M », « Inscrite au bloc #N ». Each is a 20px Carbon glyph (edit, key, send, checkmark, block) on a 2px `shell-selected` thread, a 600 label with its real elapsed time at right (« +2,3 s », 12px), and a 12px `shell-muted` note. States: **done** (ok glyph, the thread after it tinted ok), **now** (a 16px shell-accent spinner), **todo** and **skip** (`shell-selected` glyph, 400 muted label), **bad** (red glyph and label, then a 12px/600 red alert line). A refusal by the contract stops the pipeline there. The whole pipeline is re-read every 350ms while waiting.
- **Données brutes:** a disclosure per step, 12px/500 in shell accent, opened by a small chevron drawn in CSS that rotates 90° (the same device as the dossier's « rules » disclosure). Inside: a 12px/600 title, a `raw-data` well (shell-raised, 2px, 8px padding, Mono small) and, for the built call, the gloss line translating raw values (tenths of a degree, seconds since 1970, millionths of a degree) in plain French. Open disclosures stay open as the pipeline advances.
- **Derniers blocs:** a feed of rows on a `72px | 92px | 1fr | auto` grid: number at 600, what it holds (« vide », « N inscriptions » in shell accent at 500), the proposer, and the time in seconds. A row the user caused reads « votre action » and is marked by a `shell-raised` fill and 600 text, never a side stripe. A newly arrived block flashes a 28% shell-accent fill that fades over 1.6s. A shell-accent link leads to the Registre.
- **In the business view:** a signed-action outcome shows a compact inline pipeline (14px icons, 13px, wrapping) and a « Voir en coulisses » link button that opens the drawer on that action.

### Freshness line
At the right of the Registre and Réseau page heads: an 8px dot (ok fresh, warn when the last block is over 12 s old, bad offline) and a 13px `ink-2` line such as « À jour · bloc #8 764 il y a 2 s ». The KPI strip, the header block number and this line all read the same latest-block record, so they never disagree.

### Segmented control
A range or view picker: buttons 32px tall, 12px padding, 13px/500 in `ink-2`, inside one 2px-cornered `rule-strong` outline, separated by hairlines. Hover fills `hover`; the pressed option inverts to ink with layer text, like a pressed chip. Used for the heartbeat range (30 min, 3 h, 24 h, Tout).

### Heartbeat strip (Registre)
The chain's pulse in one tile titled « Battement de la chaîne », with the segmented range at right (stacked under the title on phones). An SVG at least 124px tall:
- **Time scale:** piecewise. Time in which the chain produced blocks takes the width; any pause longer than 10 minutes collapses into a 48px break drawn as two slanted `ink-2` strokes (« // ») and labelled by its duration (« 17 h », « 30 min »). The axis labels the start, each resumption after a break, round ticks between, and « maintenant » at the right end; the date is added only when the day changes. Labels never overlap; ticks that would collide are dropped.
- **Marks:** a cover pattern of 1px `rule-strong` ticks every 4px at 55% where the validators produced empty blocks (one every 2 s); a 3px glacier bar per block holding an inscription (darkening on hover); a breach-red bar for a block whose inscription raised an alert; an ink bar for the selected block. The user's own latest inscription carries a 3.5px ring marker (layer fill, 2px glacier stroke) above its bar. The right edge is a dashed `ink-2` « maintenant » line with a translucent glacier tick that flashes when a new block arrives.
- **Labels:** above the bars, in two rows placed by priority so they never collide: the selected block (« #8 761 », with its cause if it is an alert), « votre inscription » in glacier text, then alert causes in red (« rupture 9,4 °C », « délai dépassé »), most recent first.
- **Default range:** the narrowest of 30 min, 3 h, 24 h and Tout that holds the last three inscriptions and the latest alert; a range the person picks is kept.
- **Legend:** inline 12px items with drawn keys, listing only what the strip shows: bloc avec inscription, alerte (if any), votre dernière inscription (if shown), blocs vides (only when empty-block runs are drawn), pause (if any), maintenant.
- Bars are clickable and select the block in the ledger and the block panel.

### Ledger (Registre)
A flush tile « Inscriptions » with a « Derniers blocs, vides compris » checkbox at right. A table of three columns, Bloc / Quand / Inscription (`layer-2` header at 600, rows 10px 16px, hairline rules). Each inscription is a French sentence capped at 72ch with the actor in bold; under it, alert badges sit on the inscription that caused them and an info badge reads « votre inscription » on the user's own. The raw call (12px mono), its gloss and « Signée par … · clé publique 0x… » appear only in « Vue blockchain ». Runs of empty blocks between inscriptions are a hairline gap divider with an inline 12px count (« 3 blocs vides depuis la dernière inscription »). Rows hover to `hover`, the selected row is `glacier-tint`, a new row flashes the glacier tint over 1.8s. A foot line gives the count and a small secondary « Afficher des inscriptions plus anciennes ». On phones the time moves under the block number and the Quand column hides.

### Block panel
The selected block, beside the ledger (sticky at ≥900px of `main`) or under it. A 13px meta line (proposer, time, count), then three linked tiles on a `1fr 32px 1fr 32px 1fr` grid: previous, current, next. Each tile (`block-tile`, 4px, `layer-2`, 12px) stacks the number at 14px/600, then « précédent » over « empreinte », each a label over a short hash. The current tile is `layer` with the glacier selection ring; the next block not yet produced is a dashed transparent tile reading « pas encore produit ». The halves that prove a link (one tile's « empreinte », the next tile's « précédent ») are in `cold-text` with a 2px `cold-band` underline. SVG elbow connectors in `cold-band` run from each « précédent » to its parent's « empreinte », arrowhead on the parent; to the not-yet-produced block the wire is dashed `rule-strong` with no arrow. On phones the tiles stack and the connectors run down the right side. Directly under the tiles: one 13px sentence explaining the link, then « Simuler une falsification » (secondary, Carbon edit icon) with the hint « Dans votre navigateur seulement : rien n'est écrit. ». Facts and a three-cell proof row (one column on phones) follow.

### Tamper simulation
Opened from the block panel, entirely in the browser. It opens with an info callout saying so (« rien n'est envoyé, rien n'est écrit sur la blockchain »), an editable text of the block's content, and a hint. The real block hash is Keccak-256 of its header; the simulation uses a pure-JS SHA-256 of content and parent, recomputed on every keystroke, which is enough to show the principle. A vertical chain of `sim-block` rows (72px number column, the short « empreinte », a seal line) joined by link rows (12px with a Carbon link or unlink icon: « Lien intact » in ok, broken in red at 500, « Lien refait par le falsificateur » in `ink-2`). Only the falsified block takes the breach frame (border plus selection ring) and a red « modifiée » badge. In step 2 (« Recalculer les blocs suivants ») the recomputed blocks are neutral (`layer`, `rule-strong` border) with a neutral « recalculée » badge; their only red is the seal line « Sceaux invalides : signés pour l'ancienne empreinte ». A verdict paragraph capped at 68ch closes it, then « Arrêter la simulation ».

### Network topology (Réseau)
A centred SVG map: this machine in the middle inside a 27px `rule-strong` self ring, the others around it, joined by 1.5px `rule-strong` edges. A validator is a filled ink disc with a layer-coloured Carbon glyph; an ordinary node is a layer disc with an ink 1.5px stroke and ink glyph. Names at 13px/600, subtitles 12px `ink-2`. The last block's proposer carries a 2px glacier ring that settles from a thicker ring, and small glacier packets travel from it to its peers. A disconnected peer gets a dashed amber edge (5 4) and a dashed amber disc with a muted glyph. Below, a 12px caption legend lists validator and node, the proposer ring with « Dernier bloc : #N, proposé par … » when known, and « Connexion coupée » only when a link is down.

### Quorum gauge
Beside the map. A figure line (1.75rem/600, 1.25rem on phones) then one 24px cell per validator, 4px apart, 2px corners: online cells fill ok; when the quorum is only just held they fill warn; when it is lost the missing cells take a `breach-tint` fill and breach border. A 2px ink threshold mark overhangs the cells by 8px at the quorum position, labelled « seuil » in 12px `ink-2` (right-aligned when the threshold is the last cell). A sentence under it (52ch max) says how many validators can still drop out.

### Facts band (« Cette machine »)
A full-width tile holding a `dl.facts` grid: `repeat(auto-fit, minmax(200px, 1fr))`, 16px × 32px gaps. Terms are 13px `ink-2`; values in body; a badge may follow; help text under a value is 13px at regular weight in `ink-2`, never bold. A fact may span the whole row.

### Network journal
A list sized to its content: rows on a `16px | 1fr | auto` grid with 10px gaps, 8px vertical padding, hairline separators, 14px text, a 16px Carbon icon in `ink-2` or a state colour, and a 12px time.

### Skeleton
Before the first read of a blockchain section, two or three 12px grey lines (2px corners, widths 100 / 80 / 60%) with a slow `layer-2` to `hover` shimmer stand in for content. Never a spinner over an empty tile.

### Live motion
Motion reports something the chain just did, and only that. All use the expressive ease-out `cubic-bezier(0.16, 1, 0.3, 1)` unless noted: **check-in** (a finished pipeline step's icon scales in from 0.4, 160ms), **arrive** (new rail block, 28% shell-accent fill fading over 1.6s; new ledger row, glacier tint over 1.8s), **beat-now** (the « maintenant » tick fades from full to 35% over 1.8s), **ring** (the proposer ring settles from 0.8 scale and 6px stroke over 1.8s), **tick-in** (the block number in the header network pill, shown in « Vue blockchain », fades from shell accent over 0.9s), **rail-in** (the drawer slides 24px in over 240ms on the productive curve), **skeleton** (1.4s linear loop). Phase 4 adds, on the productive curve: **proof-open** (a block proof fades in from 4px above over 160ms), **fresh row** (a new timetable row's cells fade from the glacier tint over 1.2s) and **glossary hit** (a deep-linked entry's tint fades over 2s after 0.3s). Under `prefers-reduced-motion: reduce` every one of them is off, and the topology packets are not drawn.

## Do's and Don'ts

### Do:
- **Do** use Carbon Icons only, inlined as SVG on their 32px grid at 16–20px, with `fill="currentColor"`; keep the Apache-2.0 notice beside the icon map.
- **Do** render every tolerated range through the gauge on the fixed −25..+25 °C track, followed by its category word and the numeric range.
- **Do** mark a breach by ringing the band in red and naming it in words; never by colour alone.
- **Do** keep status tags as 22px pills with an icon and a French label, coloured by the state mapping in Components.
- **Do** keep tiles flat with a 1px hairline and a 4px radius; reserve the overlay shadow for dialogs, the account and notification menus, the term popover, and the toast.
- **Do** use the 2px glacier focus outline, inset 2px, on every interactive element.
- **Do** keep the role names verbatim: Fournisseur, Transporteur, Gestionnaire, Destinataire.
- **Do** show key figures as one hairline-split strip; carry state in the value colour plus a leading 16px state icon.
- **Do** outline a state box in the app (verdict line, callout) with a full 1px border in its line colour over its tint, with an icon. On the public page the verdict is set open between two hairlines, its state carried by the icon and title colour.
- **Do** label both ends of a chart's time axis, and end an open excursion at « maintenant » with a dashed edge.
- **Do** use the shell-signal and shell-icon tokens for state on the ink shell, and only there.
- **Do** show raw blockchain values (calls, hashes, keys, signers) only in « Vue blockchain », and always beside their plain-French gloss.
- **Do** scope « votre action » and « votre inscription » to the account that signed, and mark them with a tint, a badge or a ring, never with a side stripe.
- **Do** draw time on the heartbeat strip piecewise: pauses over 10 minutes become 48px « // » breaks labelled by duration, and the right edge is « maintenant ».
- **Do** list in a legend only the marks the figure actually shows.
- **Do** mark a proven hash link in glacier (`cold-text` with a `cold-band` underline and connectors), and keep the arrowhead on the parent.
- **Do** label a tamper simulation as browser-only before it starts, and keep the breach frame on the one block actually changed.
- **Do** switch off every live animation under reduced motion.
- **Do** put a record's proof on its own line: on the public page each timetable row's block cell opens that block's proof in place.
- **Do** explain a domain word with the 18px « ? » term button and the one shared popover; keep the technical line and the « Tout le glossaire » link inside the app.

### Don't:
- **Don't** show an IBM logo, the IBM name, or any Food Trust or TradeLens branding; the reference is the style only.
- **Don't** use green, amber or red for anything other than state; red is only for a breach, a dispute, a fault or a destructive action.
- **Don't** use uppercase or tracked-out labels, eyebrows or kickers above titles.
- **Don't** put drop shadows on tiles, tables, callouts or badges.
- **Don't** round buttons or fields past 2px, or tiles past 4px; pills are for badges, chips, the seal and counts only.
- **Don't** use any icon set other than Carbon Icons, or emoji and text glyphs as icons.
- **Don't** rescale the gauge per lot.
- **Don't** mark state with a coloured bar on one side of a tile, callout, key figure or row. The 3px shell-accent bar on the current side-nav item is the one coloured side edge in the system; the 2px underlines (selected tab, expanded Coulisses toggle, linked hash) are selection and link marks, not state.
- **Don't** paint recomputed blocks in a tamper simulation red; only their seal line is red.
- **Don't** let the header, the KPI strip and the freshness line read different latest blocks; they share one record.
- **Don't** recolour or redraw the glacier band to show a breach; draw the excursion outside it.
- **Don't** tint a key-figure cell's background to show state.
