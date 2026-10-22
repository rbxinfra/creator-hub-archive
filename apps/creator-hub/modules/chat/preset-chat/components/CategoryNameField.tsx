import type { ChangeEvent, FocusEvent, FunctionComponent } from 'react';
import { useCallback } from 'react';
import { TextInput } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MaxCategoryNameLength,
  MinCategoryNameLength,
  collapseWhitespace,
} from '../constants/presetChatConstants';
import useTextFieldValidation from '../hooks/useTextFieldValidation';
import type { PresetStatus } from '../types';
import QuickWordsStatusBadge from './QuickWordsStatusBadge';

type CategoryNameFieldProps = {
  value: string;
  state: PresetStatus;
  onChange: (value: string) => void;
  isNew?: boolean;
  isDisabled?: boolean;
  overrideStatus?: PresetStatus;
};

const CategoryNameField: FunctionComponent<CategoryNameFieldProps> = ({
  value,
  state,
  onChange,
  isNew,
  isDisabled,
  overrideStatus,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
  const { hasError, markFocused, markBlurred } = useTextFieldValidation(
    value,
    MinCategoryNameLength,
    isNew,
  );

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onChange(event.target.value);
    },
    [onChange],
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      markBlurred();
      const collapsed = collapseWhitespace(event.target.value);
      if (collapsed !== event.target.value) {
        onChange(collapsed);
      }
    },
    [markBlurred, onChange],
  );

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
            onFocus={markFocused}
            onBlur={handleBlur}
            placeholder={translate('Label.CategoryPlaceholder', {
              max: String(MaxCategoryNameLength),
            })}
            isDisabled={isDisabled}
            hasError={hasError}
          />
        </div>
        <div className='height-1000 flex items-center'>
          <QuickWordsStatusBadge status={state} overrideStatus={overrideStatus} />
        </div>
      </div>
      {hasError && (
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
