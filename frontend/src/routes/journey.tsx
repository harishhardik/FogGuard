/*
 * Tailwind v4 entry: config lives here, with no tailwind.config.js or PostCSS plugin.
 * - Keep every @import in this top block, above @theme and the rest of the file. Install an
 *   npm package before @importing its CSS. Never @import a remote URL (web fonts, CDN CSS): the
 *   build resolves @import from the filesystem. Load those with a <link> in the head() of
 *   src/routes/__root.tsx and name the family in a --font-* token in @theme inline below.
 */
@import "tailwindcss" source(none);
@source "../src";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

/*
 * Design system definition.
 *
 * The design lives in this file: oklch color tokens on the shadcn variables
 * (--background, --foreground, --primary, --secondary, --muted, --accent, ...) plus
 * new tokens as needed, font tokens, and custom styles and animations.
 * --popover colours dropdown, select, menu and popover panels and follows --card;
 * --accent colours their highlighted item.
 *
 * The @theme inline block maps CSS custom properties to Tailwind utility
 * classes (e.g. --color-primary -> bg-primary, text-primary).
 *
 * The :root and .dark blocks define the actual color values using oklch.
 * All colors MUST use oklch format.
 *
 * To add a new semantic color:
 * 1. Add the variable to :root (light value) and .dark (dark value)
 * 2. Register it in @theme inline as --color-<name>: var(--<name>)
 */

@theme inline {
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --radius-2xl: calc(var(--radius) + 8px);
  --radius-3xl: calc(var(--radius) + 12px);
  --radius-4xl: calc(var(--radius) + 16px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-ring-offset-background: var(--background);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-cyan: var(--cyan);
  --color-risk-lower: var(--risk-lower);
  --color-risk-moderate: var(--risk-moderate);
  --color-risk-high: var(--risk-high);
  --color-risk-severe: var(--risk-severe);
  --color-risk-unknown: var(--risk-unknown);
  --font-sans: "Geist", "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, SFMono-Regular, monospace;
  --shadow-soft: var(--shadow-soft);
  --shadow-float: var(--shadow-float);
}

:root {
  --radius: 1rem;
  --background: oklch(0.978 0.005 258.3);
  --foreground: oklch(0.21 0.034 263.4);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.21 0.034 263.4);
  --popover: var(--card);
  --popover-foreground: var(--card-foreground);
  --primary: oklch(0.546 0.215 262.9);
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.96 0.008 253.9);
  --secondary-foreground: oklch(0.21 0.034 263.4);
  --muted: oklch(0.96 0.008 253.9);
  --muted-foreground: oklch(0.47 0.03 264);
  --accent: oklch(0.96 0.008 253.9);
  --accent-foreground: oklch(0.21 0.034 263.4);
  --destructive: oklch(0.577 0.215 27.3);
  --destructive-foreground: oklch(1 0 0);
  --border: oklch(0.927 0.007 260.7);
  --input: oklch(0.927 0.007 260.7);
  --ring: oklch(0.546 0.215 262.9);
  --cyan: oklch(0.609 0.111 221.7);
  --risk-lower: oklch(0.596 0.127 163.2);
  --risk-moderate: oklch(0.666 0.157 58.3);
  --risk-high: oklch(0.646 0.194 41.1);
  --risk-severe: oklch(0.577 0.215 27.3);
  --risk-unknown: oklch(0.71 0.027 261.1);
  --shadow-soft:
    0 1px 2px oklch(0.21 0.034 263.4 / 0.04), 0 8px 24px -12px oklch(0.21 0.034 263.4 / 0.12);
  --shadow-float:
    0 2px 6px oklch(0.21 0.034 263.4 / 0.06), 0 18px 40px -18px oklch(0.21 0.034 263.4 / 0.28);
  --chart-1: var(--primary);
  --chart-2: var(--cyan);
  --chart-3: var(--risk-lower);
  --chart-4: var(--risk-moderate);
  --chart-5: var(--risk-severe);
  --sidebar: var(--card);
  --sidebar-foreground: var(--foreground);
  --sidebar-primary: var(--primary);
  --sidebar-primary-foreground: var(--primary-foreground);
  --sidebar-accent: var(--accent);
  --sidebar-accent-foreground: var(--accent-foreground);
  --sidebar-border: var(--border);
  --sidebar-ring: var(--ring);
}

.dark {
  color-scheme: dark;
  --background: oklch(0.164 0.025 261.6);
  --foreground: oklch(0.984 0.003 247.9);
  --card: oklch(0.222 0.038 261.6);
  --card-foreground: oklch(0.984 0.003 247.9);
  --popover: oklch(0.256 0.043 261.1);
  --popover-foreground: oklch(0.984 0.003 247.9);
  --primary: oklch(0.714 0.143 254.6);
  --primary-foreground: oklch(0.164 0.025 261.6);
  --secondary: oklch(0.256 0.043 261.1);
  --secondary-foreground: oklch(0.984 0.003 247.9);
  --muted: oklch(0.256 0.043 261.1);
  --muted-foreground: oklch(0.76 0.03 256.8);
  --accent: oklch(0.312 0.047 260.8);
  --accent-foreground: oklch(0.984 0.003 247.9);
  --destructive: oklch(0.711 0.166 22.2);
  --destructive-foreground: oklch(0.164 0.025 261.6);
  --border: oklch(0.312 0.047 260.8);
  --input: oklch(0.312 0.047 260.8);
  --ring: oklch(0.714 0.143 254.6);
  --cyan: oklch(0.797 0.134 211.5);
  --risk-lower: oklch(0.773 0.153 163.2);
  --risk-moderate: oklch(0.837 0.164 84.4);
  --risk-high: oklch(0.758 0.159 55.9);
  --risk-severe: oklch(0.711 0.166 22.2);
  --risk-unknown: oklch(0.554 0.041 257.4);
  --shadow-soft: 0 1px 2px oklch(0 0 0 / 0.3), 0 8px 24px -12px oklch(0 0 0 / 0.5);
  --shadow-float: 0 2px 6px oklch(0 0 0 / 0.35), 0 18px 40px -18px oklch(0 0 0 / 0.7);
}

@layer base {
  * {
    border-color: var(--color-border);
  }

  html {
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  body {
    background-color: var(--color-background);
    color: var(--color-foreground);
    font-feature-settings: "ss01", "cv11";
  }

  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }

  h1,
  h2,
  h3 {
    text-wrap: balance;
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
}

/* Floating map controls only. */
@utility glass {
  background: color-mix(in oklab, var(--card) 82%, transparent);
  backdrop-filter: blur(14px) saturate(1.4);
  border: 1px solid color-mix(in oklab, var(--border) 80%, transparent);
  box-shadow: var(--shadow-float);
}

/* Diagonal lines for a departure time that can't be used. Colour comes from --hatch. */
@utility fg-hatch {
  background-image: repeating-linear-gradient(
    135deg,
    var(--hatch, var(--muted-foreground)) 0 1.5px,
    transparent 1.5px 5px
  );
  box-shadow: inset 0 0 0 1px var(--hatch, var(--muted-foreground));
}

@utility surface {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-soft);
}

/* ---------- Leaflet ---------- */
.leaflet-container {
  background: var(--muted);
  font-family: inherit;
  color: var(--foreground);
}
.leaflet-tile-pane {
  filter: saturate(0.5) brightness(1.04) contrast(0.96);
}
.dark .leaflet-tile-pane {
  filter: invert(1) hue-rotate(185deg) saturate(0.45) brightness(0.82) contrast(0.92);
}
.leaflet-container .leaflet-control-attribution {
  background: color-mix(in oklab, var(--card) 80%, transparent);
  color: var(--muted-foreground);
  font-size: 10px;
  padding: 1px 6px;
  border-top-left-radius: 8px;
}
.leaflet-container .leaflet-control-attribution a {
  color: var(--muted-foreground);
}
.fg-marker {
  background: transparent;
  border: 0;
}
path.fg-casing {
  stroke: var(--card);
}
path.fg-seg {
  stroke: var(--risk-unknown);
  transition:
    stroke 0.4s ease,
    stroke-width 0.2s ease;
  cursor: pointer;
}
path.fg-seg[data-risk="lower"] {
  stroke: var(--risk-lower);
}
path.fg-seg[data-risk="moderate"] {
  stroke: var(--risk-moderate);
}
path.fg-seg[data-risk="high"] {
  stroke: var(--risk-high);
}
path.fg-seg[data-risk="severe"] {
  stroke: var(--risk-severe);
}
path.fg-draw {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: fg-draw 0.35s ease-out forwards;
  animation-delay: var(--fg-delay, 0ms);
}
path.fg-seg[data-risk="unknown"] {
  stroke-dasharray: 0.03 0.05;
  stroke-dashoffset: 0;
  animation: none;
}
@keyframes fg-draw {
  to {
    stroke-dashoffset: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  path.fg-draw {
    animation: none;
    stroke-dashoffset: 0;
  }
}
.leaflet-tooltip.fg-tooltip {
  background: var(--popover);
  color: var(--popover-foreground);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow-float);
  padding: 10px 12px;
  white-space: normal;
}
.leaflet-tooltip.fg-tooltip::before {
  display: none;
}
.leaflet-tooltip.fg-label {
  background: color-mix(in oklab, var(--card) 92%, transparent);
  color: var(--foreground);
  border: 1px solid var(--border);
  border-radius: 999px;
  box-shadow: 0 1px 3px oklch(0 0 0 / 0.12);
  padding: 1px 7px;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.leaflet-tooltip.fg-label::before {
  display: none;
}
