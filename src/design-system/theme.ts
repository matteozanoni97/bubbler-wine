/* =====================================================================
 * BUBBLER — Theme tipizzato per React / Recharts
 * Mirror di tokens.css / tokens.json. Light mode.
 *
 *   import { theme, chartSeries, statusColor } from "@/design-system/theme";
 *
 * Per i colori di brand nei componenti, preferire le CSS custom properties
 * (var(--wine-color-primary)) così segui automaticamente il tema attivo.
 * Questo oggetto serve dove ti servono i valori in JS: Recharts, canvas,
 * librerie che non leggono il CSS, test, ecc.
 * ===================================================================== */

export const theme = {
  color: {
    bg: "#EFE9DD",
    surface: "#FFFFFF",
    surfaceRaised: "#F6F2E9",
    surfaceSunken: "#E6DECC",
    surfaceInverse: "#14110D",
    border: "#D8CDB6",
    borderStrong: "#C9BFA8",
    text: "#14110D",
    textMuted: "#5A5142",
    textSubtle: "#8A8275",
    textInverse: "#EFE9DD",
    primary: "#F0402C",
    primaryHover: "#D32D1B",
    primaryTint: "#F8DAD3",
    onPrimary: "#FFFFFF",
    secondary: "#1E5A6E",
    secondaryHover: "#164656",
    secondaryTint: "#DCE7EA",
    onSecondary: "#EFE9DD",
    accent: "#E8A317",
    accentTint: "#F8EACB",
    focus: "#1E5A6E",
  },

  /** Stati diagnosi: ok / verifica / attenzione / allerta */
  status: {
    ok:       { base: "#2E7D58", text: "#226045", bg: "#D9E7E0" },
    check:    { base: "#1E5A6E", text: "#164656", bg: "#DCE7EA" },
    warning:  { base: "#E8A317", text: "#A6760E", bg: "#F8EACB" },
    critical: { base: "#F0402C", text: "#D32D1B", bg: "#F8DAD3" },
  },

  /** Colori serie per i grafici di fermentazione (Recharts) */
  chart: {
    babo: "#F0402C",        // zuccheri °Babo / Brix — metrica eroe
    tempMass: "#1E5A6E",    // temperatura massa
    tempCap: "#4E97A8",     // temperatura cappello
    interventi: "#6F4E8E",  // interventi / eventi sul mosto
    alert: "#D32D1B",       // soglie / fasce di allerta
    grid: "rgba(20,17,13,0.08)",
    axis: "#8A8275",
    categorical: ["#F0402C", "#1E5A6E", "#4E97A8", "#E8A317", "#6F4E8E", "#2E7D58"],
  },

  font: {
    display: "'Bricolage Grotesque', 'IBM Plex Sans', system-ui, sans-serif",
    sans: "'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  fontSize: {
    xs: "0.75rem", sm: "0.875rem", base: "1rem", md: "1.125rem",
    lg: "1.25rem", xl: "1.5rem", "2xl": "1.875rem", "3xl": "2.25rem", "4xl": "3rem",
  },
  fontWeight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  lineHeight: { tight: 1.1, snug: 1.3, normal: 1.55 },
  letterSpacing: { tight: "-0.03em", normal: "0", wide: "0.08em" },

  space: {
    1: "0.25rem", 2: "0.5rem", 3: "0.75rem", 4: "1rem", 5: "1.25rem",
    6: "1.5rem", 8: "2rem", 10: "2.5rem", 12: "3rem", 16: "4rem",
  },
  radius: { sm: "6px", md: "10px", lg: "16px", xl: "22px", pill: "999px" },
  shadow: {
    sm: "0 1px 2px rgba(20,17,13,0.06)",
    md: "0 4px 14px rgba(20,17,13,0.08)",
    lg: "0 24px 60px rgba(20,17,13,0.14)",
  },
  interaction: {
    focusRing: "0 0 0 3px rgba(30,90,110,0.45)",
    focusRingOffset: "2px",
    touchTarget: "44px",
  },
  motion: {
    ease: "cubic-bezier(0.2,0.7,0.2,1)",
    durationFast: "120ms",
    duration: "200ms",
  },
} as const;

export type Theme = typeof theme;

/* ---------------------------------------------------------------------
 * Helper grafici
 * ------------------------------------------------------------------- */

/** Mappa nome serie → { key, label, color } per legende e <Line dataKey>. */
export const chartSeries = {
  babo:        { key: "babo",        label: "Zuccheri (°Babo)",      color: theme.chart.babo },
  tempMass:    { key: "tempMass",    label: "Temperatura massa",     color: theme.chart.tempMass },
  tempCap:     { key: "tempCap",     label: "Temperatura cappello",  color: theme.chart.tempCap },
  interventi:  { key: "interventi",  label: "Interventi",            color: theme.chart.interventi },
} as const;

export type ChartSeriesKey = keyof typeof chartSeries;
export type StatusKey = keyof typeof theme.status;

/** Ritorna la terna colore per uno stato diagnosi. */
export function statusColor(status: StatusKey) {
  return theme.status[status];
}

/** Props comuni per <CartesianGrid> / assi Recharts on-brand. */
export const rechartsDefaults = {
  grid: { stroke: theme.chart.grid, strokeDasharray: "0" },
  axis: {
    stroke: theme.chart.axis,
    tick: { fill: theme.chart.axis, fontFamily: theme.font.mono, fontSize: 12 },
  },
} as const;

export default theme;
