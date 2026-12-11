'use memo';

import type { FC, ReactNode, RefObject } from 'react';
import {
  AnalyticsAnnotationsControl,
  getCoreAnnotationOptionDescriptor,
  reconcileCoreAnnotationSelection,
} from '@rbx/creator-analytics/core';
import { AnnotationType } from '@modules/clients/analytics';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  AnnotationConfig,
  AnnotationSelectableCategory,
  type AnnotationOptions,
} from '../../constants/annotationConfig';
import useAnalyticsDescriptorTranslate from '../../hooks/useAnalyticsDescriptorTranslate';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import { descriptorToTranslationKey } from '../../utils/descriptorToTranslationKey';

export type ChartConfiguratorAnnotationOptionRendererArgs = {
  readonly option: AnnotationOptions;
  readonly label: string;
};

type ChartConfiguratorAnnotationsControlProps = {
  readonly className?: string;
  readonly options: readonly AnnotationOptions[];
  readonly value: readonly AnnotationOptions[];
  readonly defaultValue?: readonly AnnotationOptions[];
  readonly onChange: (value: AnnotationOptions[]) => void;
  readonly onOpenChange?: (open: boolean) => void;
  readonly formatValueExtraLabels?: readonly string[];
  readonly hasValueOverride?: boolean;
  readonly additionalInsidePointerRefs?: readonly RefObject<HTMLElement | null>[];
  readonly renderOption?: (args: ChartConfiguratorAnnotationOptionRendererArgs) => ReactNode;
};

type TranslationDependencies = ReturnType<typeof useRAQIV2TranslationDependencies>;

export const reconcileAnnotationSelection = (
  current: readonly AnnotationOptions[],
  next: readonly AnnotationOptions[],
  defaults?: readonly AnnotationOptions[],
): AnnotationOptions[] =>
  reconcileCoreAnnotationSelection<AnnotationOptions>(current, next, defaults, 'None');

export const isAnnotationOption = (value: string): value is AnnotationOptions => {
  if (value === 'None') {
    return true;
  }
  if (isValidEnumValue(AnnotationSelectableCategory, value)) {
    return true;
  }
  return isValidEnumValue(AnnotationType, value) && !AnnotationConfig[value].category;
};

export const getAnnotationOptionLabel = (
  option: AnnotationOptions,
  translate: TranslationDependencies['translate'],
): string => {
  const descriptor = getCoreAnnotationOptionDescriptor(option);
  return translate(descriptorToTranslationKey(descriptor));
};

const ChartConfiguratorAnnotationsControl: FC<ChartConfiguratorAnnotationsControlProps> = ({
  className,
  options,
  value,
  defaultValue,
  onChange,
  onOpenChange,
  formatValueExtraLabels,
  hasValueOverride,
  additionalInsidePointerRefs,
  renderOption,
}) => {
  const { translate } = useRAQIV2TranslationDependencies();

  const translateLabel = useAnalyticsDescriptorTranslate(translate);

  return (
    <AnalyticsAnnotationsControl
      className={className}
      options={options}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onOpenChange={onOpenChange}
      formatValueExtraLabels={formatValueExtraLabels}
      hasValueOverride={hasValueOverride}
      additionalInsidePointerRefs={additionalInsidePointerRefs}
      translateLabel={translateLabel}
      renderOption={renderOption}
    />
  );
};

export default ChartConfiguratorAnnotationsControl;
