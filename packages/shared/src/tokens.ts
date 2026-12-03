export const designTokens = {
  colors: {
    background: "#090909",
    surface: "#121212",
    surfaceElevated: "#181818",
    surfaceHover: "#282828",
    text: "#FFFFFF",
    textMuted: "#B3B3B3",
    border: "#2A2A2A",
    accent: "#1ED760",
    accentHover: "#1FDF64",
    danger: "#F87171",
  },
  spacing: {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 20,
    6: 24,
    8: 32,
  },
  radius: {
    sm: 6,
    md: 10,
    lg: 16,
    full: 999,
  },
  typography: {
    fontFamily: "Inter, 'Plus Jakarta Sans', system-ui, sans-serif",
  },
  flavour: {
    religious_melody: "#F59E0B",
    cultural: "#A78BFA",
    abroad: "#38BDF8",
    new_music: "#22C55E",
    oldies: "#FB7185",
  },
} as const;
