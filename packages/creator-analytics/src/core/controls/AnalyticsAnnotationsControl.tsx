import React, { type FC, type ReactNode, type RefObject, useCallback, useMemo } from 'react';
import {
  useAnalyticsSurfaceState,
  isCoreAlertAnnotationType,
} from '../state/AnalyticsSurfaceStateScope';
import {
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
} from '../types/metadata';
import {
  AnalyticsAnnotationType,
  type AnalyticsAnnotationType as TAnalyticsAnnotationType,
} from '../types/protocol';
import { FoundationLikeMultiSelect } from './FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from './FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import { useControlTranslation } from './useControlTranslation';

export const CoreAnnotationSelectableCategory = {
  Insights: 'Insights',
  Version: 'Version',
} as const;

export type CoreAnnotationSelectableCategory =
  (typeof CoreAnnotationSelectableCategory)[keyof typeof CoreAnnotationSelectableCategory];

export type CoreAnnotationCategoryMapping =
  | CoreAnnotationSelectableCategory
  | null
  | 'NotSelectableCategory';

export const CORE_ANNOTATION_CATEGORY_LABEL_DESCRIPTORS: Readonly<
  Record<CoreAnnotationSelectableCategory, TranslationDescriptor>
> = {
  [CoreAnnotationSelectableCategory.Insights]: {
    key: 'Label.AnnotationCategory.Insights',
    namespace: ANALYTICS_NAMESPACE,
  },
  [CoreAnnotationSelectableCategory.Version]: {
    key: 'Label.AnnotationCategory.Version',
    namespace: ANALYTICS_NAMESPACE,
  },
};

export const CORE_ANNOTATION_CATEGORY_BY_TYPE: Readonly<
  Record<TAnalyticsAnnotationType, CoreAnnotationCategoryMapping>
> = {
  [AnalyticsAnnotationType.AdsActivity]: null,
  [AnalyticsAnnotationType.PlaceIcon]: null,
  [AnalyticsAnnotationType.PlaceThumbnail]: null,
  [AnalyticsAnnotationType.PlaceVideo]: null,
  [AnalyticsAnnotationType.PlaceVersion]: CoreAnnotationSelectableCategory.Version,
  [AnalyticsAnnotationType.Benchmark]: CoreAnnotationSelectableCategory.Insights,
  [AnalyticsAnnotationType.CreatorRegexChange]: CoreAnnotationSelectableCategory.Insights,
  [AnalyticsAnnotationType.FunnelStepNameChange]: null,
  [AnalyticsAnnotationType.LiveEvent]: null,
  [AnalyticsAnnotationType.CustomMatchmaking]: null,
  [AnalyticsAnnotationType.EngineRelease]: null,
  [AnalyticsAnnotationType.MemoryStoreRequestsAlert]: null,
  [AnalyticsAnnotationType.MemoryStoreMemoryUsageAlert]: null,
  [AnalyticsAnnotationType.ClientCrashRateNotStableAlert]: null,
  [AnalyticsAnnotationType.RetentionCorhortDisclaimer]: 'NotSelectableCategory',
  [AnalyticsAnnotationType.ConfigVersion]: CoreAnnotationSelectableCategory.Version,
  [AnalyticsAnnotationType.Announcement]: 'NotSelectableCategory',
  [AnalyticsAnnotationType.ExtendedServicesEnablement]: null,
  [AnalyticsAnnotationType.ConfiguredAlertIncident]: null,
};

export const CORE_ANNOTATION_LABEL_DESCRIPTORS: Readonly<
  Record<TAnalyticsAnnotationType, TranslationDescriptor>
> = {
  [AnalyticsAnnotationType.AdsActivity]: {
    key: 'Label.Annotation.AdsActivity',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.PlaceIcon]: {
    key: 'Label.Annotation.PlaceIcon',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.PlaceThumbnail]: {
    key: 'Label.Annotation.PlaceThumbnail',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.PlaceVideo]: {
    key: 'Label.Annotation.PlaceVideo',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.PlaceVersion]: {
    key: 'Label.Annotation.PlaceVersion',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.Benchmark]: {
    key: 'Label.Annotation.Benchmark',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.CreatorRegexChange]: {
    key: 'Label.Annotation.CreatorRegexChange',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.FunnelStepNameChange]: {
    key: 'Label.Annotation.FunnelStepNameChange',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.LiveEvent]: {
    key: 'Label.Annotation.Events',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.CustomMatchmaking]: {
    key: 'Label.Annotation.CustomMatchmaking',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.EngineRelease]: {
    key: 'Label.Annotation.EngineRelease',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.MemoryStoreRequestsAlert]: {
    key: 'Label.Annotation.MemoryStoreAlerts',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.MemoryStoreMemoryUsageAlert]: {
    key: 'Label.Annotation.MemoryStoreAlerts',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.ClientCrashRateNotStableAlert]: {
    key: 'Label.Annotation.ClientCrashRateNotStableAlert',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.RetentionCorhortDisclaimer]: {
    key: 'Label.Annotation.ForwardLookingRetention',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.ConfigVersion]: {
    key: 'Label.Annotation.ConfigVersion',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.Announcement]: {
    key: 'Label.Annotation.GlobalAnnouncement',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.ExtendedServicesEnablement]: {
    key: 'Label.Annotation.ExtendedServicesEnablement',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsAnnotationType.ConfiguredAlertIncident]: {
    key: 'Label.Annotation.ConfiguredAlertIncident',
    namespace: ANALYTICS_NAMESPACE,
  },
};

export type CoreAnnotationTypeWithoutCategory = Exclude<
  TAnalyticsAnnotationType,
  | typeof AnalyticsAnnotationType.PlaceVersion
  | typeof AnalyticsAnnotationType.Benchmark
  | typeof AnalyticsAnnotationType.CreatorRegexChange
  | typeof AnalyticsAnnotationType.ConfigVersion
>;

export type CoreAnnotationOption =
  | 'None'
  | CoreAnnotationSelectableCategory
  | CoreAnnotationTypeWithoutCategory;

const ALL_ANNOTATION_TYPES: readonly TAnalyticsAnnotationType[] =
  Object.values(AnalyticsAnnotationType);
const ANNOTATION_TYPE_VALUES: ReadonlySet<string> = new Set<string>(ALL_ANNOTATION_TYPES);

const isKnownAnnotationType = (value: string): value is TAnalyticsAnnotationType =>
  ANNOTATION_TYPE_VALUES.has(value);

const isSelectableCategory = (value: string): value is CoreAnnotationSelectableCategory =>
  value === CoreAnnotationSelectableCategory.Insights ||
  value === CoreAnnotationSelectableCategory.Version;

const isAnnotationTypeWithoutCategory = (
  type: TAnalyticsAnnotationType,
): type is CoreAnnotationTypeWithoutCategory => !CORE_ANNOTATION_CATEGORY_BY_TYPE[type];

export const isCoreAnnotationTypeNotSelectable = (type: TAnalyticsAnnotationType): boolean =>
  CORE_ANNOTATION_CATEGORY_BY_TYPE[type] === 'NotSelectableCategory';

export const isCoreAnnotationOption = (value: string): value is CoreAnnotationOption => {
  if (value === 'None') {
    return true;
  }
  if (isSelectableCategory(value)) {
    return true;
  }
  return isKnownAnnotationType(value) && isAnnotationTypeWithoutCategory(value);
};

export const reconcileCoreAnnotationSelection = <TOption extends string>(
  current: readonly TOption[],
  next: readonly TOption[],
  defaults?: readonly TOption[],
  noneOption?: TOption,
): TOption[] => {
  const noneValue = noneOption;
  if (next.length === 0 && current.length === 0) {
    return defaults ? [...defaults] : [];
  }
  if (
    noneValue !== undefined &&
    ((!current.includes(noneValue) && next.includes(noneValue)) ||
      (current.length > 0 && next.length === 0))
  ) {
    return [noneValue];
  }
  return noneValue !== undefined ? next.filter((o) => o !== noneValue) : [...next];
};

export const getCoreAnnotationOptionDescriptor = (
  option: CoreAnnotationOption,
): TranslationDescriptor => {
  if (option === 'None') {
    return { key: 'Label.None', namespace: ANALYTICS_NAMESPACE };
  }
  if (isSelectableCategory(option)) {
    return CORE_ANNOTATION_CATEGORY_LABEL_DESCRIPTORS[option];
  }
  return CORE_ANNOTATION_LABEL_DESCRIPTORS[option];
};

export const getCoreAnnotationOptionLabel = (
  option: CoreAnnotationOption,
  translate: (descriptor: TranslationDescriptor) => string,
): string => translate(getCoreAnnotationOptionDescriptor(option));

export const getCoreAnnotationOptionsFromTypes = (
  annotationTypes: readonly (TAnalyticsAnnotationType | 'None')[],
): CoreAnnotationOption[] => {
  const uniqueOptions = new Set<CoreAnnotationOption>();

  annotationTypes.forEach((type) => {
    if (type === 'None') {
      uniqueOptions.add('None');
      return;
    }

    if (isAnnotationTypeWithoutCategory(type)) {
      uniqueOptions.add(type);
      return;
    }

    const category = CORE_ANNOTATION_CATEGORY_BY_TYPE[type];
    if (!category) {
      uniqueOptions.add('None');
      return;
    }

    if (category !== 'NotSelectableCategory') {
      uniqueOptions.add(category);
    }
  });

  return Array.from(uniqueOptions);
};

export const getCoreAnnotationTypesFromOptions = (
  annotationOptions: readonly CoreAnnotationOption[],
): Array<TAnalyticsAnnotationType | 'None'> => {
  const types = new Set<TAnalyticsAnnotationType | 'None'>();

  annotationOptions.forEach((option) => {
    if (option === 'None') {
      types.add('None');
    } else if (isSelectableCategory(option)) {
      ALL_ANNOTATION_TYPES.forEach((type) => {
        if (CORE_ANNOTATION_CATEGORY_BY_TYPE[type] === option) {
          types.add(type);
        }
      });
    } else {
      types.add(option);
    }
  });

  return Array.from(types);
};

export type CoreAnnotationOptionRendererArgs<
  T extends CoreAnnotationOption = CoreAnnotationOption,
> = {
  readonly option: T;
  readonly label: string;
};

export type AnalyticsAnnotationsControlProps<
  T extends CoreAnnotationOption = CoreAnnotationOption,
> = {
  readonly className?: string;
  readonly minMenuWidth?: number;
  readonly options: readonly T[];
  readonly value: readonly T[];
  readonly defaultValue?: readonly T[];
  readonly onChange: (value: T[]) => void;
  readonly onOpenChange?: (open: boolean) => void;
  readonly formatValueExtraLabels?: readonly string[];
  readonly hasValueOverride?: boolean;
  readonly additionalInsidePointerRefs?: readonly RefObject<HTMLElement | null>[];
  readonly renderOption?: (args: CoreAnnotationOptionRendererArgs<T>) => ReactNode;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
};

const EMPTY_EXTRA_LABELS: readonly string[] = [];

export function AnalyticsAnnotationsControl<T extends CoreAnnotationOption = CoreAnnotationOption>({
  className,
  minMenuWidth,
  options,
  value,
  defaultValue,
  onChange,
  onOpenChange,
  formatValueExtraLabels = EMPTY_EXTRA_LABELS,
  hasValueOverride,
  additionalInsidePointerRefs,
  renderOption,
  translateLabel,
}: AnalyticsAnnotationsControlProps<T>) {
  const { translate } = useControlTranslation(translateLabel);

  const label = translate({ key: 'Label.Dimension.Annotations', namespace: ANALYTICS_NAMESPACE });

  const getOptionLabel = useCallback(
    (option: CoreAnnotationOption): string => getCoreAnnotationOptionLabel(option, translate),
    [translate],
  );

  const handleChange = useCallback(
    (nextValues: string[]) => {
      const cleanedNext = nextValues.filter((item): item is T =>
        options.some((option) => option === item),
      );
      onChange(
        reconcileCoreAnnotationSelection(
          value,
          cleanedNext,
          defaultValue,
          options.find((option) => option === 'None'),
        ),
      );
    },
    [defaultValue, onChange, options, value],
  );

  const formatValue = useCallback(
    (values: string[]) => {
      const labelled = values
        .filter(isCoreAnnotationOption)
        .filter((v) => v !== 'None')
        .map((v) => getOptionLabel(v));
      labelled.push(...formatValueExtraLabels);
      if (labelled.length === 0) {
        return getOptionLabel('None');
      }
      return labelled.join(', ');
    },
    [formatValueExtraLabels, getOptionLabel],
  );

  const renderedOptions = useMemo(
    () =>
      options.map((option) => {
        const optionLabel = getOptionLabel(option);
        const renderedOption = renderOption?.({ option, label: optionLabel });
        if (renderedOption !== undefined) {
          return renderedOption;
        }
        return <MenuItem key={option} value={option} title={optionLabel} />;
      }),
    [getOptionLabel, options, renderOption],
  );

  const mutableValue = useMemo(() => [...value], [value]);

  return (
    <FoundationLikeMultiSelect
      className={className}
      minMenuWidth={minMenuWidth}
      label={label}
      size='Medium'
      placeholder={label}
      value={mutableValue}
      onValueChange={handleChange}
      onOpenChange={onOpenChange}
      formatValue={formatValue}
      hasValue={hasValueOverride ?? value.length > 0}
      additionalInsidePointerRefs={additionalInsidePointerRefs}>
      <Menu>
        <MenuSection>{renderedOptions}</MenuSection>
      </Menu>
    </FoundationLikeMultiSelect>
  );
}

export const AnalyticsSurfaceAnnotationsControl: FC<{
  readonly className?: string;
  readonly minMenuWidth?: number;
}> = (menuProps) => {
  const {
    supportedAnnotationTypes,
    defaultAnnotationTypes,
    selectedAnnotationTypes,
    setSelectedAnnotationTypes,
  } = useAnalyticsSurfaceState();

  const options = useMemo(
    () =>
      getCoreAnnotationOptionsFromTypes([
        'None',
        ...supportedAnnotationTypes.filter((type) => !isCoreAlertAnnotationType(type)),
      ]),
    [supportedAnnotationTypes],
  );
  const defaultValue = useMemo(
    () =>
      getCoreAnnotationOptionsFromTypes(
        defaultAnnotationTypes.filter((type) => !isCoreAlertAnnotationType(type)),
      ),
    [defaultAnnotationTypes],
  );
  const selectedOptions = useMemo<CoreAnnotationOption[]>(() => {
    // Default alerts are pinned on requests, not selectable annotations.
    const selected = getCoreAnnotationOptionsFromTypes(
      selectedAnnotationTypes.filter((type) => type !== 'None' && !isCoreAlertAnnotationType(type)),
    );
    return selected.length > 0 ? selected : ['None'];
  }, [selectedAnnotationTypes]);

  const handleChange = useCallback(
    (nextOptions: CoreAnnotationOption[]) => {
      // A category can include types belonging to other pages. Do not write
      // those types to a host binding (for example, a shared Engagement URL).
      setSelectedAnnotationTypes(
        getCoreAnnotationTypesFromOptions(nextOptions).filter(
          (type) => type === 'None' || supportedAnnotationTypes.includes(type),
        ),
      );
    },
    [setSelectedAnnotationTypes, supportedAnnotationTypes],
  );

  if (options.length === 1) {
    return null;
  }

  return (
    <AnalyticsAnnotationsControl
      {...menuProps}
      options={options}
      value={selectedOptions}
      defaultValue={defaultValue}
      onChange={handleChange}
    />
  );
};
