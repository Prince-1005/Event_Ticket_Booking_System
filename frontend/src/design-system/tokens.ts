/**
 * Centralized Design System Tokens (Phase 1)
 * All components, motion sequences, and themes derive strictly from these tokens.
 */

export const DESIGN_TOKENS = {
  colors: {
    paper: {
      bg: "#F4F1EA",
      surface: "#FFFFFF",
      surfaceAlt: "#EAE5DA",
      ink: "#0B0B0C",
      inkMuted: "#45454D",
      accentSignal: "#FF3B00",
      accentSignalInk: "#0B0B0C",
      accentAlt: "#0047FF",
      accentAltInk: "#FFFFFF",
      warning: "#FFD600",
      warningInk: "#0B0B0C",
      success: "#007A33",
      successInk: "#FFFFFF",
      error: "#D50000",
      errorInk: "#FFFFFF",
    },
    void: {
      bg: "#0B0B0C",
      surface: "#141417",
      surfaceAlt: "#1D1D22",
      ink: "#F4F1EA",
      inkMuted: "#A8A8B3",
      accentSignal: "#FF4D1A",
      accentSignalInk: "#0B0B0C",
      accentAlt: "#C2FF00",
      accentAltInk: "#0B0B0C",
      warning: "#FFE600",
      warningInk: "#0B0B0C",
      success: "#00D95F",
      successInk: "#0B0B0C",
      error: "#FF3B3B",
      errorInk: "#0B0B0C",
    },
  },
  typography: {
    display: "'Bebas Neue', 'Impact', 'Arial Narrow', sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    sans: "'Space Grotesk', system-ui, -apple-system, sans-serif",
  },
  borders: {
    thin: "2px",
    thick: "3px",
    heavy: "4px",
    radius: "0px",
  },
  shadows: {
    sm: "3px 3px 0px var(--border-ink)",
    md: "5px 5px 0px var(--border-ink)",
    lg: "8px 8px 0px var(--border-ink)",
    accent: "6px 6px 0px var(--accent-signal)",
  },
  spacing: {
    unit: 4,
    gridGap: "16px",
    sectionY: "64px",
  },
  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
  },
  zIndex: {
    base: 0,
    sticky: 20,
    header: 40,
    drawer: 50,
    toast: 60,
    cursor: 90,
  },
  motion: {
    durationFast: 0.14,
    durationSharp: 0.24,
    durationEditorial: 0.42,
    durationTicket: 0.65,
    easeSharp: [0.16, 1, 0.3, 1] as const,
    easeMechanical: [0.22, 1, 0.36, 1] as const,
    amplitudes: {
      background: 2,
      foregroundType: 4,
      poster: 8,
      ticket: 15,
    },
  },
} as const;

export type ThemeMode = "paper" | "void";
