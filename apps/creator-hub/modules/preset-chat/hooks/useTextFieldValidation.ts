import { useCallback, useState } from 'react';
import { VALID_PRESET_TEXT_REGEX, collapseWhitespace } from '../constants/presetChatConstants';

type TextFieldValidation = {
  hasError: boolean;
  markTouched: () => void;
};

// Shared validation for preset text and category name fields. A field is invalid when its
// whitespace-collapsed value is shorter than `minLength` or fails the letters-only regex. The
// error surfaces once the field has been touched, has any content, or is an explicitly saved
// (isNew === false) row. An absent flag defaults to "new" so a row can't silently opt into the
// error before it has been saved.
const useTextFieldValidation = (
  value: string,
  minLength: number,
  isNew?: boolean,
): TextFieldValidation => {
  const [touched, setTouched] = useState(false);
  const markTouched = useCallback(() => setTouched(true), []);

  const normalizedValue = collapseWhitespace(value);
  const isInvalid =
    normalizedValue.length < minLength || !VALID_PRESET_TEXT_REGEX.test(normalizedValue);
  const hasError = isInvalid && (touched || normalizedValue.length > 0 || isNew === false);

  return { hasError, markTouched };
};

export default useTextFieldValidation;
