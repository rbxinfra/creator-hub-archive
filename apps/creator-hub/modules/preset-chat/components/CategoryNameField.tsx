import type { ChangeEvent, FocusEvent, FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MaxCategoryNameLength,
  MinCategoryNameLength,
  VALID_PRESET_TEXT_REGEX,
} from '../constants/presetChatConstants';
import type { PresetStatus } from '../types';
import QuickWordsStatusBadge from './QuickWordsStatusBadge';

type CategoryNameFieldProps = {
  value: string;
  state: PresetStatus;
  onChange: (value: string) => void;
  isDisabled?: boolean;
  overrideStatus?: PresetStatus;
};

const CategoryNameField: FunctionComponent<CategoryNameFieldProps> = ({
  value,
  state,
  onChange,
  isDisabled,
  overrideStatus,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [touched, setTouched] = useState(false);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onChange(event.target.value);
    },
    [onChange],
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      setTouched(true);
      const trimmed = event.target.value.trim();
      if (trimmed !== event.target.value) {
        onChange(trimmed);
      }
    },
    [onChange],
  );

  const trimmedValue = value.trim();
  const isInvalid =
    trimmedValue.length === 0 ||
    trimmedValue.length < MinCategoryNameLength ||
    !VALID_PRESET_TEXT_REGEX.test(trimmedValue);
  const hasInvalidInput = isInvalid && (touched || trimmedValue.length > 0);

  return (
    <div className='flex flex-col gap-small'>
      <div className='flex items-end gap-medium'>
        <div className='grow'>
          <TextInput
            size='Medium'
            label={tPendingTranslation(
              'Category name',
              'Label for the category name input field',
              translationKey('Label.CategoryName', TranslationNamespace.PresetChat),
            )}
            isRequired
            maxLength={MaxCategoryNameLength}
            value={value}
            onChange={handleChange}
            onBlur={handleBlur}
            isDisabled={isDisabled}
            hasError={hasInvalidInput}
          />
        </div>
        <div className='height-1000 flex items-center'>
          <QuickWordsStatusBadge status={state} overrideStatus={overrideStatus} />
        </div>
      </div>
      {hasInvalidInput && (
        <span className='text-caption-small content-system-alert'>
          {tPendingTranslation(
            '{min}-{max} characters, letters only',
            'Error message when preset text is invalid; {min} is the minimum and {max} is the maximum character count',
            translationKey('Label.InputRequirements', TranslationNamespace.PresetChat),
            { min: String(MinCategoryNameLength), max: String(MaxCategoryNameLength) },
          )}
        </span>
      )}
    </div>
  );
};

export default CategoryNameField;
