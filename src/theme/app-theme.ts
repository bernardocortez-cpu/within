import { createContext, useContext, useMemo } from 'react';
import { StyleSheet } from 'react-native';

export type ColorScheme = 'light' | 'dark';
export type AppearancePreference = 'system' | ColorScheme;

/** Slightly off-white, so that white cards stand out from the page. */
const LIGHT_BACKGROUND = '#FCFDFE';

export const themes = {
  light: {
    background: LIGHT_BACKGROUND,
    surface: '#FFFFFF',
    subtleSurface: '#F5F6F8',
    text: '#101216',
    brandIcon: '#000000',
    secondaryText: '#626975',
    label: '#333943',
    placeholder: '#727985',
    border: '#D9DDE3',
    subtleBorder: '#E8EAEE',
    focusBorder: '#586779',
    link: '#3E526A',
    primary: '#101216',
    onPrimary: '#FFFFFF',
    error: '#B32632',
    notice: '#31577F',
    connectedStatus: '#3E6B2E',
    disconnectedStatus: '#C73737',
    statusBar: 'dark',
  },
  dark: {
    background: '#131417',
    surface: '#131417',
    subtleSurface: '#1C1E23',
    text: '#F7F9FC',
    brandIcon: '#FFFFFF',
    secondaryText: '#A5AFBF',
    label: '#D6DDE7',
    placeholder: '#8792A2',
    border: '#2A2D34',
    subtleBorder: '#212429',
    focusBorder: '#8BBCF1',
    link: '#B5CAE3',
    primary: '#FFFFFF',
    onPrimary: '#080B10',
    error: '#FFAEAE',
    notice: '#B8D5F5',
    connectedStatus: '#68E493',
    disconnectedStatus: '#FF777F',
    statusBar: 'light',
  },
} as const;

type AppTheme = typeof themes[ColorScheme];

type AppThemeContextValue = {
  appearance: AppearancePreference;
  scheme: ColorScheme;
  theme: AppTheme;
  setAppearance: (value: AppearancePreference) => Promise<void>;
};

export const AppThemeContext = createContext<AppThemeContextValue | null>(null);

export function useAppThemeContext() {
  const value = useContext(AppThemeContext);
  if (!value) throw new Error('AppThemeProvider missing');
  return value;
}

export function useAppTheme() {
  return useAppThemeContext().theme;
}

const tokenForLightColor = new Map<string, keyof AppTheme>();
for (const key of Object.keys(themes.light) as (keyof AppTheme)[]) {
  const color = themes.light[key];
  // Several light roles intentionally share a color; choose the semantic role
  // from the style property when resolving it below.
  if (!tokenForLightColor.has(color)) tokenForLightColor.set(color, key);
}

const onPrimaryTextStyle = /(primary|selected|submit|save|logout|filled|cta|button)/i;

const GLASS_BORDERS = new Set(['#DDE1E6', '#E8EAEE', '#E1E4E8', '#E4E6EA', '#D9DDE3', '#F0F1F3']);
/** Glass look for white cards in the light theme: translucent fill, white edge, no shadow. undefined = not a card value. */
function glassCardValue(styleName: string, property: string, value: unknown): unknown {
  if (!/card/i.test(styleName)) return undefined;
  if (property === 'shadowOpacity') return 0;
  if (typeof value !== 'string') return undefined;
  const v = value.toUpperCase();
  if (property === 'backgroundColor' && v === '#FFFFFF') return 'rgba(255,255,255,0.62)';
  if (property === 'borderColor' && (GLASS_BORDERS.has(v) || v.startsWith('RGBA(22,50,74'))) return GLASS_RIM.borderColor;
  return undefined;
}

function themedColor(styleName: string, property: string, value: unknown, theme: AppTheme): unknown {
  if (theme === themes.light) {
    const glass = glassCardValue(styleName, property, value);
    if (glass !== undefined) return glass;
  }
  if (typeof value !== 'string') return value;
  if (theme === themes.light) return property === 'backgroundColor' && styleName === 'root' && value.toUpperCase() === '#FFFFFF' ? LIGHT_BACKGROUND : value;

  const normalized = value.toUpperCase();
  if (normalized === '#FFFFFF' || normalized === 'WHITE') {
    if (property === 'backgroundColor') return theme.surface;
    if (property === 'color' && onPrimaryTextStyle.test(styleName)) return theme.onPrimary;
    return value;
  }
  if (normalized === '#BFC5CE' || normalized === '#C8CCD5' || normalized === '#DDE1E6' || normalized === '#E1E4E8' || normalized === '#E4E6EA') return theme.border;
  if (property === 'borderColor' && normalized.startsWith('RGBA(255,255,255,0.')) return 'rgba(255,255,255,0.07)';
  if (normalized === '#E8EAEE' || normalized === '#F0F1F3') return theme.subtleBorder;
  if (normalized === '#F1F3F5' || normalized === '#F5F6F7' || normalized === '#F5F6F8') return theme.subtleSurface;
  if (normalized === '#E8C9CC' || normalized === '#E2B4B8') return '#56373B';
  if (normalized === '#C73737') return theme.error;
  if (normalized === '#737986' || normalized === '#858B95' || normalized === '#8E9AAA') return theme.secondaryText;
  if (normalized === '#454B55') return theme.label;
  if (normalized === '#9BA1AB') return theme.placeholder;
  if (normalized === '#C8C9C6' || normalized === '#969792') return theme.secondaryText;

  if (property === 'backgroundColor' && (normalized === '#101216' || normalized === '#000000')) return theme.primary;
  if (property === 'color' && normalized === '#000000') return theme.brandIcon;

  const token = tokenForLightColor.get(normalized);
  if (!token) return value;
  if (normalized === '#101216') return property === 'backgroundColor' ? theme.primary : theme.text;
  if (token === 'statusBar') return value;
  return theme[token];
}

const SOFT_SHADOW_COLOR = '#16324A';
const PRIMARY_SHADOW_COLOR = '#101216';

/** Dark card look for the newer cards (same fill and edge the soft cards get in dark). */
export const DARK_CARD = { backgroundColor: '#1F2127', borderColor: 'rgba(255,255,255,0.07)' } as const;
/** Soft cards and buttons keep the same idea on dark: a lighter raised fill on the charcoal page, a faint bright edge and a tight deep shadow, like the light finish. */
function darkSoft(style: { shadowOpacity?: number }) {
  const button = (style.shadowOpacity ?? 0) > 0.22;
  return { shadowColor: '#000000', shadowOpacity: button ? 0.5 : 0.55, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, borderColor: 'rgba(255,255,255,0.07)', backgroundColor: '#1F2127' };
}

/** Pieces that must stay solid even in glass mode (sheets and pop-ups over content, knobs, thumbs, dots). */
const KEEP_SOLID = /sheet|modal|popup|menu|toast|knob|thumb|dot|handle|badge|swatch/i;
/** The fine rim of a glass surface, like the system's own: lighter on top, a little darker at the bottom. Spread it into a style that has a border width. */
export const GLASS_RIM = {
  borderColor: 'rgba(110,120,140,0.24)',
  borderTopColor: 'rgba(110,120,140,0.16)',
  borderBottomColor: 'rgba(110,120,140,0.34)',
} as const;
/** A translucent white card. */
export const GLASS_CARD = { backgroundColor: 'rgba(255,255,255,0.62)', ...GLASS_RIM, shadowOpacity: 0 } as const;
const WHITE_BORDERS = new Set(['#DDE1E6', '#E8EAEE', '#E1E4E8', '#E4E6EA', '#D9DDE3', '#F0F1F3', '#E5E7EB']);

/**
 * A state style (focused, invalid, selected) only says `borderColor`. The glass rim underneath sets its own top and bottom
 * colours, which win over it, so only the sides would change. Repeat the colour there so the whole outline changes.
 */
function wholeBorder(style: object): object {
  const { borderColor } = style as { borderColor?: unknown };
  if (typeof borderColor !== 'string' || Object.keys(style).some((property) => /^border(Top|Bottom)?(Width|Color)$/.test(property) && property !== 'borderColor')) return style;
  return { ...style, borderTopColor: borderColor, borderBottomColor: borderColor };
}

/** Light theme: every white surface (cards, buttons, inputs, rows, chips) becomes glass, see glassCardValue. */
function glassStyleObject(styleName: string, style: unknown): unknown {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style;
  const bg = (style as { backgroundColor?: unknown }).backgroundColor;
  const white = typeof bg === 'string' && bg.toUpperCase() === '#FFFFFF';
  if (styleName === 'root') return Object.fromEntries(Object.entries(style).map(([property, value]) => [property, themedColor(styleName, property, value, themes.light)]));
  if (!white || KEEP_SOLID.test(styleName)) return wholeBorder(style);
  return Object.fromEntries(Object.entries(style).flatMap(([property, value]): [string, unknown][] => {
    if (property === 'backgroundColor') return [[property, 'rgba(255,255,255,0.62)']];
    if (property === 'shadowOpacity') return [[property, 0]];
    if (property === 'borderColor' && typeof value === 'string' && (WHITE_BORDERS.has(value.toUpperCase()) || value.toLowerCase().startsWith('rgba(22,50,74'))) return Object.entries(GLASS_RIM);
    return [[property, value]];
  }));
}

function resolveStyleObject(styleName: string, style: unknown, theme: AppTheme): unknown {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style;
  const resolved = Object.fromEntries(Object.entries(style).map(([property, value]) => [property, themedColor(styleName, property, value, theme)]));
  if ((style as { shadowColor?: unknown }).shadowColor === SOFT_SHADOW_COLOR) {
    return { ...resolved, ...darkSoft(style as { shadowOpacity?: number }) };
  }
  if ((style as { shadowColor?: unknown }).shadowColor === PRIMARY_SHADOW_COLOR) {
    // Light primary button on dark: never let the shadow turn into a glow.
    return { ...resolved, shadowColor: '#000000', shadowOpacity: 0.55, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, borderColor: 'rgba(0,0,0,0.12)' };
  }
  return resolved;
}

/** The same soft finish for inline styles that do not go through useAppThemeStyles. */
export function softFinish<T extends object>(theme: AppTheme, light: T): T {
  if (theme === themes.light) {
    if ((light as { shadowColor?: string }).shadowColor !== SOFT_SHADOW_COLOR) return light;
    const white = String((light as { backgroundColor?: string }).backgroundColor ?? '').toUpperCase() === '#FFFFFF';
    return { ...light, ...(white ? { backgroundColor: 'rgba(255,255,255,0.62)' } : null), shadowOpacity: 0, ...GLASS_RIM };
  }
  if ((light as { shadowColor?: string }).shadowColor === PRIMARY_SHADOW_COLOR) return { ...light, shadowColor: '#000000', shadowOpacity: 0.55, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, borderColor: 'rgba(0,0,0,0.12)' };
  return { ...light, ...darkSoft(light as { shadowOpacity?: number }) };
}

/** Rebuilds module-level style sheets against the active palette. */
export function useAppThemeStyles<T extends object>(styles: T): T {
  const { theme } = useAppThemeContext();
  return useMemo(() => {
    if (theme === themes.light) {
      const glassed = Object.fromEntries(Object.entries(styles).map(([name, style]) => [name, glassStyleObject(name, style)]));
      return StyleSheet.create(glassed as never) as T;
    }
    const resolved = Object.fromEntries(
      Object.entries(styles).map(([name, style]) => [name, resolveStyleObject(name, style, theme)]),
    );
    return StyleSheet.create(resolved as never) as T;
  }, [styles, theme]);
}

// Static light palette retained for non-React exports and as the source palette
// from which existing StyleSheet definitions are resolved.
export const appTheme = themes.light;

/** Soft card finish shared across the app: a faint edge and a gentle shadow instead of a hard outline. */
export const softCard = {
  borderWidth: 1,
  borderColor: 'rgba(22,50,74,0.07)',
  shadowColor: '#16324A',
  shadowOpacity: 0.2,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 2 },
} as const;

/** Same finish as softCard with a slightly stronger shadow and a white fill (iOS draws no shadow without one), for tappable buttons and chips. */
export const softButton = { ...softCard, backgroundColor: '#FFFFFF', shadowOpacity: 0.24, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } } as const;

/** Fill for fields placed inside a card: a slightly darker inset in the soft light theme, so they stand out from the glass card; unchanged otherwise. */
export function insetField(theme: AppTheme) {
  return theme === themes.light ? { backgroundColor: 'rgba(16,40,60,0.06)', borderWidth: 0, shadowOpacity: 0 } as const : null;
}

/** Typography for text typed or hinted inside fields: a touch heavier and tighter, like the rest of the app. */
export const inputText = { fontWeight: '500', letterSpacing: -0.3 } as const;

/** Track colour for a switch that is on. iOS always draws a white thumb, so on dark the track cannot be white too. */
export function switchOnColor(theme: AppTheme) {
  return theme === themes.dark ? '#30D158' : theme.primary;
}

/** Dark (primary) buttons: flat and matte, no light rim and no shadow, so they never shine. The shadow colour differs from the soft marker on purpose so dark mode leaves it alone. */
export const softPrimary = { borderWidth: 0, borderColor: 'transparent', shadowColor: '#101216', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 } } as const;
