export const MaxCustomCategories = 3;

export const DefaultPresetsPerCategory = 5;

export const MinCategoryNameLength = 2;

export const MaxCategoryNameLength = 25;

export const MinPresetLength = 2;

export const MaxPresetLength = 25;

// The set of characters allowed in preset text and category names: letters, whitespace,
// apostrophe, and hyphen. Both regexes below are derived from this single class so the
// while-typing (INVALID_PRESET_CHARACTER_REGEX) and at-rest (VALID_PRESET_TEXT_REGEX) checks
// can't drift apart — isInvalid must stay a superset of hasInvalidCharacters.
const ALLOWED_PRESET_CHARS = "a-zA-Z\\s'-";

// Full at-rest validity: must start with a letter, end with a letter or apostrophe, and only
// contain allowed characters in between (implies a minimum length of 2).
export const VALID_PRESET_TEXT_REGEX = new RegExp(`^[a-zA-Z][${ALLOWED_PRESET_CHARS}]*[a-zA-Z']$`);

// Matches any character outside the allowed set. Used to surface only character errors while
// the user is actively typing; placement and length rules (VALID_PRESET_TEXT_REGEX /
// Min*Length) are deferred until the field is at rest.
export const INVALID_PRESET_CHARACTER_REGEX = new RegExp(`[^${ALLOWED_PRESET_CHARS}]`);

export const collapseWhitespace = (text: string): string => text.trim().replaceAll(/\s+/g, ' ');

export const isCategoryEmpty = (category: {
  name: string;
  presets: { text: string }[];
}): boolean => {
  const hasName = collapseWhitespace(category.name).length > 0;
  const hasPreset = category.presets.some((p) => collapseWhitespace(p.text).length > 0);
  return !hasName && !hasPreset;
};

export const DEFAULT_MIN_PRESETS_PER_CATEGORY = 3;

export const DEFAULT_MAX_PRESETS_PER_CATEGORY = 10;

export const PUBLISH_POLL_INTERVAL_MS = 10_000;

export const REMAINING_PUBLISHES_THRESHOLD = 3;

// Workaround: foundation-ui Alert uses items-start internally, preventing vertical centering.
// This className override centers the icon and text. Remove when fixed upstream.
export const ALERT_CENTER_CLASS =
  '[&>div:nth-child(2)]:items-center [&>div:nth-child(2)>div:first-child]:[align-self:center] [&>div:nth-child(2)>div:nth-child(2)]:items-center [&>div:nth-child(2)>div:nth-child(2)>div:first-child]:[padding-top:0]';

export const QUICK_WORDS_DOCS_URL = 'https://create.roblox.com/docs/chat/quick-words';
