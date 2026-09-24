export const MaxCustomCategories = 3;

export const DefaultPresetsPerCategory = 5;

export const MinCategoryNameLength = 2;

export const MaxCategoryNameLength = 25;

export const MinPresetLength = 2;

export const MaxPresetLength = 25;

export const VALID_PRESET_TEXT_REGEX = /^[a-zA-Z][a-zA-Z\s'-]*[a-zA-Z']$/;

export const collapseWhitespace = (text: string): string => text.trim().replaceAll(/\s+/g, ' ');

export const isCategoryEmpty = (category: {
  name: string;
  presets: { text: string }[];
}): boolean => {
  const hasName = collapseWhitespace(category.name).length > 0;
  const hasPreset = category.presets.some((p) => collapseWhitespace(p.text).length > 0);
  return !hasName && !hasPreset;
};

export const DefaultMinPresetsPerCategory = 3;

export const DefaultMaxPresetsPerCategory = 10;

export const PUBLISH_POLL_INTERVAL_MS = 10_000;

// Workaround: foundation-ui Alert uses items-start internally, preventing vertical centering.
// This className override centers the icon and text. Remove when fixed upstream.
export const ALERT_CENTER_CLASS =
  '[&>div:nth-child(2)]:items-center [&>div:nth-child(2)>div:first-child]:[align-self:center] [&>div:nth-child(2)>div:nth-child(2)]:items-center [&>div:nth-child(2)>div:nth-child(2)>div:first-child]:[padding-top:0]';
