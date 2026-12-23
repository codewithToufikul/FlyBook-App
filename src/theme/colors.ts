// FlyBook Direction B design tokens.
// Every screen should take colours/spacing from here so the whole app
// can be re-themed page by page without hunting hex values.
export const palette = {
  primary: '#1450B4',
  primaryDark: '#0E3E8C',
  sky: '#38BDF8',
  ink: '#0F1B2D',
  amber: '#E8A33D',
  danger: '#D64545',
  success: '#22A06B',
};

export const lightColors = {
  ...palette,
  background: '#F6F9FF',
  card: 'rgba(255,255,255,0.82)',
  cardSolid: '#FFFFFF',
  border: 'rgba(255,255,255,0.72)',
  borderBlue: 'rgba(20,80,180,0.14)',
  text: '#0F1B2D',
  textMuted: '#5B6B82',
  textFaint: '#8FA0B8',
  chip: 'rgba(255,255,255,0.55)',
  chipActive: '#1450B4',
  inputBg: 'rgba(255,255,255,0.75)',
  iconTile: '#E4EDFB',
  blobBlue: '#C4DFFC',
  blobSky: '#B9E7FD',
  dangerTint: '#FDECEC',
};

export const darkColors = {
  ...palette,
  primary: '#2E6BD8',
  background: '#0B1424',
  card: 'rgba(255,255,255,0.085)',
  cardSolid: '#131F33',
  border: 'rgba(255,255,255,0.16)',
  borderBlue: 'rgba(56,189,248,0.22)',
  text: '#F2F6FC',
  textMuted: '#93A5BE',
  textFaint: '#64748F',
  chip: 'rgba(255,255,255,0.08)',
  chipActive: '#2E6BD8',
  inputBg: 'rgba(255,255,255,0.07)',
  iconTile: 'rgba(56,189,248,0.14)',
  blobBlue: '#12294D',
  blobSky: '#0E3550',
  dangerTint: 'rgba(214,69,69,0.16)',
};

export type ThemeColors = typeof lightColors;
// Active theme for now; a dark toggle can switch this later.
export const colors: ThemeColors = lightColors;

export const radius = { sm: 10, md: 14, lg: 18, xl: 22, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };

// Floating tab bar: 66px bar + 12px bottom gap + safe-area inset.
// Tab screens add this much bottom padding so the last item can scroll
// clear of the pill instead of hiding underneath it.
export const layout = { tabBarClearance: 112 };

export const shadow = {
  // No Android elevation here: elevation + a translucent background makes
  // Android draw an opaque white rectangle inside the card (the "double
  // card" seen on device). iOS shadow props are safe and stay.
  card: {
    shadowColor: '#1450B4',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 0,
  },
  floating: {
    shadowColor: '#0F1B2D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 8,
  },
};
