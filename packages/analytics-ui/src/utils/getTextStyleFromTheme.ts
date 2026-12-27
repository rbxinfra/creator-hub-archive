import type { ChartTextStyle, ChartTheme } from '../theme/chartTheme';

type TTypographyVariant = Exclude<keyof ChartTheme['typography'], 'fontFamily'>;

export const getTextStyleFromTheme = (
  theme: ChartTheme,
  variant: TTypographyVariant,
): ChartTextStyle => {
  return { ...theme.typography[variant] };
};

export const getTextStyleWithoutWeightFromThemeInHTML = (
  theme: ChartTheme,
  variant: TTypographyVariant,
) => {
  const { fontFamily, lineHeight, letterSpacing, fontSize } = theme.typography[variant];
  return `font-family: ${fontFamily}; line-height: ${lineHeight}; letter-spacing: ${letterSpacing}; font-size: ${fontSize};`;
};

export const getTextStyleFromThemeInHTML = (theme: ChartTheme, variant: TTypographyVariant) => {
  return `${getTextStyleWithoutWeightFromThemeInHTML(theme, variant)} font-weight: ${theme.typography[variant].fontWeight};`;
};
