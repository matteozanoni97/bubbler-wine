/* =====================================================================
 * BUBBLER — <Logo /> componente React
 *
 * Marchio = gorgogliatore stilizzato (tubo a S + bolla che sale).
 * Il SIMBOLO è geometria pura (sempre affidabile). La WORDMARK è
 * "Bubbler" in Bricolage Grotesque: assicurati che il font sia caricato
 * (vedi fonts.md). Niente immagini: scala perfetto a qualsiasi dimensione.
 *
 * Declinazioni (il marchio può variare a seconda del contesto):
 *   variant="horizontal" → titolo app / header   (PRINCIPALE)
 *   variant="icon"       → icona app / favicon / avatar
 *   variant="stacked"    → splash / spazi stretti / social
 *   variant="wordmark"   → contesti dove il solo lettering basta
 *   variant="mark"       → solo simbolo
 *
 * tone="color"   → tratto inchiostro + bolle ciliegia (default)
 *     "ink"      → monocromatico inchiostro
 *     "inverse"  → monocromatico carta (per fondi scuri)
 *     "currentColor" → eredita il color CSS del contenitore
 * ===================================================================== */

import * as React from "react";

const INK = "#14110D";
const POP = "#F0402C";
const PAPER = "#EFE9DD";

export type LogoVariant = "horizontal" | "stacked" | "wordmark" | "mark" | "icon";
export type LogoTone = "color" | "ink" | "inverse" | "currentColor";

export interface LogoProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: LogoVariant;
  tone?: LogoTone;
  /** Altezza del marchio in px (la larghezza è proporzionale). Default per variante. */
  size?: number;
  title?: string;
}

function resolveTone(tone: LogoTone): { stroke: string; bubble: string } {
  switch (tone) {
    case "ink": return { stroke: INK, bubble: INK };
    case "inverse": return { stroke: PAPER, bubble: PAPER };
    case "currentColor": return { stroke: "currentColor", bubble: "currentColor" };
    case "color":
    default: return { stroke: INK, bubble: POP };
  }
}

/** Simbolo a due bolle (statico, bolla superiore leggermente fuori asse). */
function Mark({ height, tone }: { height: number; tone: LogoTone }) {
  const { stroke, bubble } = resolveTone(tone);
  const width = Math.round((height * 60) / 134);
  return (
    <svg width={width} height={height} viewBox="30 -4 60 134" fill="none" aria-hidden="true" focusable="false">
      <path d="M76 116 C76 99 44 99 44 80 C44 61 76 61 76 42" fill="none" stroke={stroke} strokeWidth={13} strokeLinecap="round" />
      <circle cx={60} cy={80} r={5.5} fill={bubble} />
      <circle cx={68} cy={14} r={11} fill={bubble} />
    </svg>
  );
}

function Wordmark({ fontSize, color }: { fontSize: number; color: string }) {
  return (
    <span
      style={{
        fontFamily: "'Bricolage Grotesque', 'IBM Plex Sans', system-ui, sans-serif",
        fontWeight: 700,
        fontSize,
        letterSpacing: "-0.03em",
        lineHeight: 1,
        color,
        whiteSpace: "nowrap",
      }}
    >
      Bubbler
    </span>
  );
}

export function Logo({
  variant = "horizontal",
  tone = "color",
  size,
  title = "Bubbler",
  style,
  ...rest
}: LogoProps) {
  const textColor = tone === "inverse" ? PAPER : tone === "currentColor" ? "currentColor" : INK;

  const base: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    color: tone === "currentColor" ? undefined : textColor,
    ...style,
  };

  // ICONA — simbolo in carta su quadratino ciliegia
  if (variant === "icon") {
    const s = size ?? 48;
    const r = Math.round(s * 0.225);
    const markH = Math.round(s * 0.62);
    return (
      <span role="img" aria-label={title} style={{ ...base, justifyContent: "center", width: s, height: s, background: POP, borderRadius: r }} {...rest}>
        <Mark height={markH} tone="inverse" />
      </span>
    );
  }

  if (variant === "mark") {
    return (
      <span role="img" aria-label={title} style={base} {...rest}>
        <Mark height={size ?? 40} tone={tone} />
      </span>
    );
  }

  if (variant === "wordmark") {
    return (
      <span role="img" aria-label={title} style={base} {...rest}>
        <Wordmark fontSize={size ?? 36} color={textColor} />
      </span>
    );
  }

  if (variant === "stacked") {
    const h = size ?? 56;
    return (
      <span role="img" aria-label={title} style={{ ...base, flexDirection: "column", gap: Math.round(h * 0.22) }} {...rest}>
        <Mark height={h} tone={tone} />
        <Wordmark fontSize={Math.round(h * 0.7)} color={textColor} />
      </span>
    );
  }

  // HORIZONTAL (default / principale)
  const h = size ?? 36;
  return (
    <span role="img" aria-label={title} style={{ ...base, gap: Math.round(h * 0.34) }} {...rest}>
      <Mark height={Math.round(h * 1.5)} tone={tone} />
      <Wordmark fontSize={h} color={textColor} />
    </span>
  );
}

export default Logo;
