# MORO Theme — Colours & Logo

Source of truth: `css/styles.css` (Spec Builder) and `reports/page/report.css` (Copilot Build Reports, MORO edition).

---

## 1. Brand colours

| Name | Hex | Use |
|------|-----|-----|
| MORO green | `#84BD00` | Primary brand colour, logo accent, buttons, pills, table headers |
| MORO green dark | `#6A9A00` | Hover / border on green, small headings on white |
| Lime | `#A3E635` | Accent, focus ring, glow, active states (Spec Builder) |
| Lime soft | `#C5F56B` | Start of the button gradient |
| Lime pale | `#E4FBB0` | Start of the headline gradient |
| Accent text (dark mode) | `#B5F04A` | Links and accent text on dark |
| Accent text (light mode) | `#3F6A00` | Links and accent text on light |
| Teal | `#2DD4BF` | Secondary accent, "new" status, gradient end |
| Violet | `#8B5CF6` | Background aurora only |

## 2. Gradients

| Name | Value |
|------|-------|
| Headline (dark) | `linear-gradient(100deg, #E4FBB0 0%, #A3E635 35%, #84BD00 60%, #2DD4BF 100%)` |
| Headline (light) | `linear-gradient(100deg, #4D7C0F 0%, #65A30D 45%, #0F766E 100%)` |
| Primary button | `linear-gradient(135deg, #C5F56B 0%, #A3E635 40%, #84BD00 100%)` — text `#0A0E11` |

## 3. Spec Builder — dark mode (default)

| Token | Value |
|-------|-------|
| Background `--bg` | `#0A0E11` |
| Panel `--panel` | `rgba(17, 23, 27, .74)` |
| Panel solid `--panel-solid` | `#11171B` |
| Panel 2 `--panel-2` | `#161E23` |
| Input `--input` | `#0C1215` |
| Line `--line` / strong | `rgba(255,255,255,.08)` / `rgba(255,255,255,.17)` |
| Text `--ink` | `#E8EEF0` |
| Muted `--muted` | `#97A4AB` |

## 4. Spec Builder — light mode

| Token | Value |
|-------|-------|
| Background `--bg` | `#F3F6F1` |
| Panel solid `--panel-solid` | `#FFFFFF` |
| Panel 2 `--panel-2` | `#F2F5EF` |
| Input `--input` | `#FFFFFF` |
| Line `--line` / strong | `rgba(15,25,20,.09)` / `rgba(15,25,20,.2)` |
| Text `--ink` | `#141A1D` |
| Muted `--muted` | `#56636A` |
| Header (always dark) | `rgba(14, 19, 22, .94)` |

## 5. Status colours

| Status | Dark mode | Light mode |
|--------|-----------|------------|
| OK / success bg | `rgba(163,230,53,.08)` | `#F0F8E2` |
| Warning (amber) | `#F5B544` on `rgba(245,181,68,.1)` | `#8A5300` on `#FFF4DC` |
| Info (blue) | `#7AB4FF` on `rgba(122,180,255,.1)` | `#24508F` on `#E8F0FB` |
| Error (danger) | `#FF7A7A` | `#B3261E` |
| Highlight (mark) | `rgba(245,181,68,.22)` | `#FFEEB0` |

## 6. Build Reports page (MORO edition)

| Token | Hex | Use |
|-------|-----|-----|
| `--lime` | `#84BD00` | Cover stripe, pills, table headers, KPI top |
| `--lime-d` | `#6A9A00` | Small headings, borders |
| `--lime-t` | `#F1F8E3` | Tinted insight boxes, selected item |
| `--dark` | `#121416` | Cover, hero KPI, model strip |
| `--dark2` | `#1C1F22` | Dark panels |
| `--ink` | `#1D2125` | Body text |
| `--muted` | `#5F666D` | Captions |
| `--line` | `#E3E6E8` | Borders |
| `--bg` | `#F6F7F8` | Page background |
| `--blue` / `--blue-t` | `#2F7FB6` / `#E6F0F8` | Callouts |
| Cover shape / ring | `#1A1F17` / `#3B4236` | Cover decoration |
| Chip | `#23301A` bg, `#4E6B12` border, `#CDE79A` text | Cover chips |

Chart / data colours: green `#007560`, amber `#FFC600`, red `#B00020`, grey `#6F6F6F`.

---

## 7. Logo

| File | Type | Where it is used |
|------|------|------------------|
| `assets/moro-logo.svg` | Vector (111.86 × 30.13), white text + MORO green, for dark backgrounds | Build Reports cover and PDF cover |
| `assets/morohub-logo.png` | PNG 404 × 132, transparent | Spec Builder header (101 × 33) and footer (121 × 40) |

**Rules**
- Always place on a dark background (`#0A0E11` / `#121416`). In light mode the footer logo is inverted with `filter: invert(1) hue-rotate(180deg) saturate(1.6)`.
- Height: 30 px on screen, 9 mm in PDF; width `auto`. Never stretch.
- Prefer the SVG for anything that is printed or scaled (it stays sharp). Use the PNG only at or below its native size.
- Tagline under the logo in the reports: "A DIGITAL DEWA COMPANY", `#84BD00`, 10 px, letter-spacing .22em, bold.
