import type { ChangeEvent, FocusEvent, FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { TextInput } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MaxCategoryNameLength,
  MinCategoryNameLength,
  VALID_PRESET_TEXT_REGEX,
  collapseWhitespace,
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
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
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
      const collapsed = collapseWhitespace(event.target.value);
      if (collapsed !== event.target.value) {
        onChange(collapsed);
      }
    },
    [onChange],
  );

  const normalizedValue = collapseWhitespace(value);
  const isInvalid =
    normalizedValue.length === 0 ||
    normalizedValue.length < MinCategoryNameLength ||
    !VALID_PRESET_TEXT_REGEX.test(normalizedValue);
  const hasInvalidInput = isInvalid && (touched || normalizedValue.length > 0);

  return (
    <div className='flex flex-col gap-small'>
      <div className='flex items-end gap-medium'>
        <div className='grow'>
          <TextInput
            size='Medium'
            label={translate('Label.CategoryName')}
            isRequired
            maxLength={MaxCategoryNameLength}
            value={value}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={translate('Label.CategoryPlaceholder', {
              max: String(MaxCategoryNameLength),
            })}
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
          {translate('Label.InputRequirements', {
            min: String(MinCategoryNameLength),
            max: String(MaxCategoryNameLength),
          })}
        </span>
      )}
    </div>
  );
};

export default CategoryNameField;
