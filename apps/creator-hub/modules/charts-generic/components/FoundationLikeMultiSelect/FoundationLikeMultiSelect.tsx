import { useCallback, type Ref } from 'react';
import type { PendingTranslationFormatter } from '@rbx/creator-analytics/core';
import {
  FoundationLikeMultiSelect as CoreFoundationLikeMultiSelect,
  multiSelectSizes,
  multiSelectVariants,
  type TMultiSelectProps,
  type TMultiSelectSize,
  type TMultiSelectValue,
  type TMultiSelectVariant,
} from '@rbx/creator-analytics/core';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { descriptorToTranslationKey } from '@modules/experience-analytics-shared/utils/descriptorToTranslationKey';
import useLocale from '../../context/useLocale';

export const FoundationLikeMultiSelect = ({
  ref,
  ...props
}: TMultiSelectProps & { ref?: Ref<HTMLButtonElement> }) => {
  const { tPendingTranslation: translatePending } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const forwardPending = useCallback<PendingTranslationFormatter>(
    (english, description, descriptor, params) =>
      translatePending(english, description, descriptorToTranslationKey(descriptor), params),
    [translatePending],
  );
  return (
    <CoreFoundationLikeMultiSelect
      ref={ref}
      translatePending={forwardPending}
      locale={locale}
      {...props}
    />
  );
};

export {
  multiSelectSizes,
  multiSelectVariants,
  type TMultiSelectProps,
  type TMultiSelectSize,
  type TMultiSelectValue,
  type TMultiSelectVariant,
};

export default FoundationLikeMultiSelect;
