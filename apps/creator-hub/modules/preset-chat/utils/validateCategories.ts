import {
  MinCategoryNameLength,
  MinPresetLength,
  VALID_PRESET_TEXT_REGEX,
} from '../constants/presetChatConstants';
import type { CategoryFormState } from '../types';

function isValidText(text: string, minLength: number): boolean {
  const trimmed = text.trim();
  return trimmed.length >= minLength && VALID_PRESET_TEXT_REGEX.test(trimmed);
}

export function areCategoriesValid(
  categories: CategoryFormState[],
  minPresetsPerCategory: number,
): boolean {
  return categories.every((category) => {
    if (!isValidText(category.name, MinCategoryNameLength)) {
      return false;
    }

    if (category.presets.length < minPresetsPerCategory) {
      return false;
    }

    return category.presets.every((preset) => isValidText(preset.text, MinPresetLength));
  });
}
