import { useColorScheme, type TextStyle } from 'react-native';

import type { Platform } from '@/portfolio/types';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, full: 999 } as const;

/** The smallest size that is comfortable to tap. */
export const TOUCH_SIZE = 48;

export const TAB_BAR_HEIGHT = 64;

/** Keeps lines readable on tablets and in a desktop browser. */
export const MAX_WIDTH = 640;

const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const type = {
  hero: { fontSize: 34, lineHeight: 42, fontWeight: '600', ...tabular },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  strong: { fontSize: 16, lineHeight: 24, fontWeight: '600', ...tabular },
  body: { fontSize: 16, lineHeight: 24, ...tabular },
  small: { fontSize: 14, lineHeight: 20, ...tabular },
  caption: { fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextStyle>;

interface Palette {
  background: string;
  /** Behind grouped content and inside text fields. */
  surface: string;
  border: string;
  text: string;
  mutedText: string;
  accent: string;
  onAccent: string;
  /** Behind a selected chip or a notice. */
  accentSurface: string;
  positive: string;
  negative: string;
  onNegative: string;
  /** The bars of the graphs. Not a platform's colour, because they are not about a platform. */
  data: string;
  /** The slices of a pie chart, in an order that keeps neighbours apart for colour-blind people. */
  slices: readonly string[];
  /** The slice for everything that has no colour of its own. */
  otherSlice: string;
  /** Each platform keeps its colour everywhere. Always shown next to its name. */
  platforms: Record<Platform, string>;
}

const light: Palette = {
  background: '#ffffff',
  surface: '#f4f4f4',
  border: '#dcdcdc',
  text: '#191919',
  mutedText: '#5f5f5f',
  accent: '#0f4a96',
  onAccent: '#ffffff',
  accentSurface: '#e3edf9',
  positive: '#0a6b3d',
  negative: '#b3261e',
  onNegative: '#ffffff',
  data: '#6a4ce2',
  slices: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  otherSlice: '#b4b4b4',
  platforms: { crowdcube: '#257de0', republic_europe: '#f47230', wefunder: '#00b894' },
};

const dark: Palette = {
  background: '#191919',
  surface: '#262626',
  border: '#3d3d3d',
  text: '#efefef',
  mutedText: '#a8a8a8',
  accent: '#9cc4f5',
  onAccent: '#0b2344',
  accentSurface: '#1f3350',
  positive: '#6fd19c',
  negative: '#ffb4ab',
  onNegative: '#690005',
  data: '#9887ef',
  slices: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  otherSlice: '#5c5c5c',
  platforms: { crowdcube: '#338ced', republic_europe: '#e76624', wefunder: '#00a888' },
};

export interface Theme {
  isDark: boolean;
  colors: Palette;
}

const LIGHT: Theme = { isDark: false, colors: light };
const DARK: Theme = { isDark: true, colors: dark };

/** Follows the light or dark setting of the phone. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}
