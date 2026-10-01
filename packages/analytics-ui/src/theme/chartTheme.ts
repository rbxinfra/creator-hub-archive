import { TokensDark, TokensLight } from '@rbx/design-foundations';

export type ChartColorMode = 'light' | 'dark';

type FoundationTokens = typeof TokensLight;

type FoundationTypographyToken = FoundationTokens['Typography']['BodyMedium'];

export type ChartTextStyle = {
  fontFamily: string;
  fontWeight: string;
  fontSize: string;
  lineHeight: number;
  letterSpacing: string;
};

/**
 * Concrete Foundation token values for places that cannot use Tailwind classes,
 * such as Highcharts options and the HTML strings its formatters return.
 */
export type ChartTheme = {
  mode: ChartColorMode;
  color: {
    contentEmphasis: string;
    contentDefault: string;
    contentMuted: string;
    contentInverseEmphasis: string;
    strokeEmphasis: string;
    surface0: string;
    extendedWhite: string;
    extendedBlack: string;
  };
  typography: {
    fontFamily: string;
    bodyMedium: ChartTextStyle;
    labelMedium: ChartTextStyle;
  };
};

// Formatters interpolate the family into double-quoted `style` attributes.
const toSingleQuotedFontFamily = (fontFamily: string): string => fontFamily.replaceAll('"', "'");

const toChartTextStyle = (token: FoundationTypographyToken): ChartTextStyle => ({
  fontFamily: toSingleQuotedFontFamily(token.FontFamily),
  fontWeight: token.FontWeight,
  fontSize: `${token.FontSize}px`,
  lineHeight: token.LineHeight,
  letterSpacing: `${token.LetterSpacing}em`,
});

const createChartTheme = (mode: ChartColorMode, tokens: FoundationTokens): ChartTheme => ({
  mode,
  color: {
    contentEmphasis: tokens.Color.Content.Emphasis,
    contentDefault: tokens.Color.Content.Default,
    contentMuted: tokens.Color.Content.Muted,
    contentInverseEmphasis: tokens.Inverse.Content.Emphasis,
    strokeEmphasis: tokens.Color.Stroke.Emphasis,
    surface0: tokens.Color.Surface.Surface_0,
    extendedWhite: tokens.Color.Extended.White.White_100,
    extendedBlack: tokens.Color.Extended.Gray.Gray_1200,
  },
  typography: {
    fontFamily: toSingleQuotedFontFamily(tokens.Typography.BodyMedium.FontFamily),
    bodyMedium: toChartTextStyle(tokens.Typography.BodyMedium),
    labelMedium: toChartTextStyle(tokens.Typography.LabelMedium),
  },
});

export const lightChartTheme: ChartTheme = createChartTheme('light', TokensLight);

export const darkChartTheme: ChartTheme = createChartTheme('dark', TokensDark);

export const getChartTheme = (mode: ChartColorMode): ChartTheme =>
  mode === 'dark' ? darkChartTheme : lightChartTheme;
