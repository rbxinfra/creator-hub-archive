import { useCallback, useState } from 'react';
import {
  INVALID_PRESET_CHARACTER_REGEX,
  VALID_PRESET_TEXT_REGEX,
  collapseWhitespace,
} from '../constants/presetChatConstants';

type TextFieldValidation = {
  hasError: boolean;
  markFocused: () => void;
  markBlurred: () => void;
};

// Shared validation for preset text and category name fields.
//
// While the user is actively editing a field (it's focused) we only surface disallowed
// characters, so length and placement rules don't flash a length error mid-edit — this holds
// on every visit to the field, not just the first. Length/placement rules apply only once the
// field is at rest: it has been interacted with (blurred at least once) or is an explicitly
// saved (isNew === false) row. An absent isNew flag defaults to "new" so a row can't silently
// opt into the error before it has been saved.
const useTextFieldValidation = (
  value: string,
  minLength: number,
  isNew?: boolean,
): TextFieldValidation => {
  const [touched, setTouched] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const markFocused = useCallback(() => setIsFocused(true), []);
  const markBlurred = useCallback(() => {
    setTouched(true);
    setIsFocused(false);
  }, []);

  const normalizedValue = collapseWhitespace(value);
  const isInvalid =
    normalizedValue.length < minLength || !VALID_PRESET_TEXT_REGEX.test(normalizedValue);
  const hasInvalidCharacters =
    normalizedValue.length > 0 && INVALID_PRESET_CHARACTER_REGEX.test(normalizedValue);

  // Full rules only when the field is at rest (not focused) and has been committed.
  const showFullValidation = !isFocused && (touched || isNew === false);
  const hasError = showFullValidation ? isInvalid : hasInvalidCharacters;

  return { hasError, markFocused, markBlurred };
};

export default useTextFieldValidation;
