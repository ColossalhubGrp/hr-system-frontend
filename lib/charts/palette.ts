/**
 * Shared chart palette — the single source of truth for colour on every
 * chart surface in the app.
 *
 * It encodes the Storytelling-with-Data brief the product owner set:
 *   • ONE accent carries the insight — brand navy. Single-series charts
 *     (the common case) are navy, not a rainbow.
 *   • Grey is for context — prior periods, "Other", recessive series.
 *   • A rainbow is only ever reached for genuine multi-series identity,
 *     and even then it's a fixed, colour-blind-safe order, never cycled.
 *
 * The categorical order below was validated with the dataviz skill's
 * `validate_palette.js` (OKLab CVD ΔE + lightness band + chroma floor +
 * contrast) in BOTH light and dark modes. Light clears every hard gate
 * (contrast WARNs are covered because every chart ships direct labels, a
 * legend and a table view); dark passes outright. If you change a hue,
 * re-run the validator and keep only a passing order — the ordering is
 * the colour-blind-safety mechanism, not cosmetic.
 *
 * Consumption: the values live as CSS custom properties in globals.css
 * (`--chart-accent`, `--chart-context`, `--chart-1`…`--chart-8`) with a
 * light set on `:root` and a dark set under `.dark`, so a chart that
 * references the role vars is theme-aware in one place. Recharts/SVG
 * `fill`/`stroke` resolve `var(--…)` natively. Use the `chart*` helpers
 * below for that; the raw `CHART_HEX` maps are for the rare consumer
 * (canvas, chart.js) that can't take a CSS variable.
 */

export type ThemeMode = "light" | "dark";

/** Raw hex, by theme — for consumers that can't take a CSS variable. */
export const CHART_HEX: Record<ThemeMode, {
  accent: string;
  context: string;
  categorical: string[];
}> = {
  light: {
    accent: "#203060", // brand navy — the insight
    context: "#AAB1C2", // recessive navy-grey — context / prior / Other
    categorical: [
      "#2B6DB4", // brand blue
      "#F47230", // orange
      "#00B894", // brand mint-family aqua
      "#F2A600", // yellow
      "#EE7FAC", // magenta
      "#008A17", // green
      "#6A4CE2", // violet
      "#EC4647", // red
    ],
  },
  dark: {
    accent: "#4A90D9", // brand blue — navy reads too dark on the dark surface
    context: "#5C6474",
    categorical: [
      "#4A90D9",
      "#E76624",
      "#23A6AC",
      "#D28E05",
      "#E24D8B",
      "#0AAC23",
      "#9887EF",
      "#EB6263",
    ],
  },
};

/** Number of distinct categorical hues before a series folds into context. */
export const CATEGORICAL_LIMIT = CHART_HEX.light.categorical.length;

/** The insight accent, as a theme-aware CSS variable. */
export const chartAccent = "var(--chart-accent)";

/** Recessive grey for context / prior period / "Other", theme-aware. */
export const chartContext = "var(--chart-context)";

/**
 * Colour for the i-th series (0-based), as a theme-aware CSS variable.
 * A single-series chart should use {@link chartAccent} instead. Any series
 * past the 8th folds into {@link chartContext} rather than cycling a hue
 * (cycling would reuse a colour and break identity — fold to "Other" or
 * facet instead).
 */
export function chartSeries(i: number): string {
  if (i < 0 || i >= CATEGORICAL_LIMIT) return chartContext;
  return `var(--chart-${i + 1})`;
}
