import React, { type FC, useCallback, useMemo } from 'react';
import { InputChip, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useAnalyticsHost } from '../../host/AnalyticsHostProvider';
import { useCoreChartPresentation } from '../../host/useCoreChartPresentation';
import { useAnalyticsSurfaceState } from '../../state/AnalyticsSurfaceStateScope';
import type { CoreFilterEntry } from '../../state/surfaceResolvers';
import {
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
  type DimensionMetadata,
} from '../../types/metadata';
import { AnalyticsDimensionValueType } from '../../types/protocol';
import { createDimensionFilterLabel } from '../../utils/dimensionFilterLabel';
import { getSelectableDimensionPresetValues } from '../../utils/dimensionValues';
import { updateCoreFilterValues } from '../filterStateUtils';
import { useControlTranslation } from '../useControlTranslation';

export type CoreFilterChipItem = {
  readonly dimension: string;
  readonly label: string;
  readonly unsupported?: boolean;
};

export type DeriveCoreFilterChipItemsParams = {
  readonly filters: readonly CoreFilterEntry[];
  readonly supportedDrawerDimensions: readonly string[];
  readonly dimensionsShownElsewhere?: readonly string[];
  readonly resolveDimensionChipConfig: (dimension: string) =>
    | {
        readonly dimensionLabel: string;
        readonly formatValue: (value: string) => string;
        readonly blankOption?: string;
      }
    | undefined;
  readonly resolveUnsupportedDimensionChipConfig?: (dimension: string) =>
    | {
        readonly dimensionLabel: string;
        readonly formatValue: (value: string) => string;
      }
    | undefined;
};

export const deriveCoreFilterChipItems = ({
  filters,
  supportedDrawerDimensions,
  dimensionsShownElsewhere,
  resolveDimensionChipConfig,
  resolveUnsupportedDimensionChipConfig,
}: DeriveCoreFilterChipItemsParams): CoreFilterChipItem[] => {
  const result: CoreFilterChipItem[] = [];
  const drawerSet = new Set(supportedDrawerDimensions);
  const elsewhereSet = new Set(dimensionsShownElsewhere ?? []);

  supportedDrawerDimensions.forEach((dimension) => {
    const filter = filters.find((f) => f.dimension === dimension);
    if (!filter || filter.values.length === 0) {
      return;
    }
    const config = resolveDimensionChipConfig(dimension);
    if (!config) {
      return;
    }
    if (
      config.blankOption !== undefined &&
      filter.values.length === 1 &&
      filter.values[0] === config.blankOption
    ) {
      return;
    }
    const formattedValues = filter.values.map((v) => config.formatValue(v));
    result.push({
      dimension,
      label: `${config.dimensionLabel}: ${formattedValues.join(', ')}`,
      unsupported: false,
    });
  });

  filters.forEach((filter) => {
    if (
      drawerSet.has(filter.dimension) ||
      elsewhereSet.has(filter.dimension) ||
      filter.values.length === 0
    ) {
      return;
    }
    const config = resolveUnsupportedDimensionChipConfig?.(filter.dimension);
    if (!config) {
      return;
    }
    const formattedValues = filter.values.map((v) => config.formatValue(v));
    result.push({
      dimension: filter.dimension,
      label: `${config.dimensionLabel}: ${formattedValues.join(', ')}`,
      unsupported: true,
    });
  });

  return result;
};

export type AnalyticsFilterChipsProps = {
  readonly chips: readonly CoreFilterChipItem[];
  readonly onDeleteSupportedFilter: (dimension: string) => void;
  readonly onDeleteUnsupportedFilter: (dimension: string) => void;
  readonly translateLabel?: (
    descriptor: TranslationDescriptor,
    params?: Readonly<Record<string, string>>,
  ) => string;
  readonly className?: string;
};

export const AnalyticsFilterChips: FC<AnalyticsFilterChipsProps> = ({
  chips,
  onDeleteSupportedFilter,
  onDeleteUnsupportedFilter,
  translateLabel,
  className,
}) => {
  const { translate, tPendingTranslation } = useControlTranslation(translateLabel);

  const disabledRemoveLabel = translate({
    key: 'Action.DeleteFilter',
    namespace: ANALYTICS_NAMESPACE,
  });
  const unsupportedTooltip = translate({
    key: 'Description.UnsupportedFilter',
    namespace: ANALYTICS_NAMESPACE,
  });

  if (chips.length === 0) {
    return null;
  }

  return (
    <div className={className ?? 'flex wrap items-center gap-small padding-bottom-medium'}>
      {chips.map((chip) => {
        if (chip.unsupported) {
          return (
            <Tooltip key={chip.dimension} position='top-center' title={unsupportedTooltip}>
              <TooltipTrigger asChild>
                <span className='inline-flex opacity-[0.6]'>
                  <InputChip
                    text={chip.label}
                    size='Small'
                    removeLabel={disabledRemoveLabel}
                    onRemove={() => onDeleteUnsupportedFilter(chip.dimension)}
                  />
                </span>
              </TooltipTrigger>
            </Tooltip>
          );
        }
        return (
          <InputChip
            key={chip.dimension}
            text={chip.label}
            size='Small'
            removeLabel={tPendingTranslation(
              'Remove filter: {filter}',
              'Accessible name for removing an applied analytics filter chip. {filter} is its localized label and selected values.',
              { key: 'Action.RemoveAppliedFilter', namespace: 'CreatorDashboard.Analytics' },
              { filter: chip.label },
            )}
            onRemove={() => onDeleteSupportedFilter(chip.dimension)}
          />
        );
      })}
    </div>
  );
};

export const AnalyticsSurfaceFilterChips: FC<{
  readonly drawerDimensions: readonly DimensionMetadata[];
  readonly dimensionsShownElsewhere?: readonly string[];
  readonly allKnownDimensions?: Readonly<Record<string, DimensionMetadata>>;
  readonly className?: string;
}> = ({ drawerDimensions, dimensionsShownElsewhere, allKnownDimensions, className }) => {
  const host = useAnalyticsHost();
  const { filters, setFilters } = useAnalyticsSurfaceState();
  const { rendererDeps } = useCoreChartPresentation();

  const drawerDimensionMap = useMemo(() => {
    const map = new Map<string, DimensionMetadata>();
    drawerDimensions.forEach((dim) => map.set(dim.id, dim));
    return map;
  }, [drawerDimensions]);

  const chips = useMemo(() => {
    const resolveConfig = (meta: DimensionMetadata | undefined) => {
      if (!meta) {
        return undefined;
      }
      const selectable = getSelectableDimensionPresetValues(meta);
      const blankOption =
        meta.singular && meta.valueType === AnalyticsDimensionValueType.Enum
          ? (meta.optionOrder?.find((value) => selectable.some((entry) => entry.value === value)) ??
            selectable[0]?.value)
          : undefined;
      return {
        dimensionLabel: host.translate(meta.name),
        formatValue: createDimensionFilterLabel(meta, rendererDeps),
        blankOption,
      };
    };

    return deriveCoreFilterChipItems({
      filters,
      supportedDrawerDimensions: drawerDimensions.map((d) => d.id),
      dimensionsShownElsewhere,
      resolveDimensionChipConfig: (dimId) => resolveConfig(drawerDimensionMap.get(dimId)),
      resolveUnsupportedDimensionChipConfig: (dimId) => resolveConfig(allKnownDimensions?.[dimId]),
    });
  }, [
    allKnownDimensions,
    dimensionsShownElsewhere,
    drawerDimensionMap,
    drawerDimensions,
    filters,
    host,
    rendererDeps,
  ]);

  const handleDeleteFilter = useCallback(
    (dimension: string) => {
      setFilters((previous) => updateCoreFilterValues(previous, dimension, null));
    },
    [setFilters],
  );

  return (
    <AnalyticsFilterChips
      chips={chips}
      onDeleteSupportedFilter={handleDeleteFilter}
      onDeleteUnsupportedFilter={handleDeleteFilter}
      className={className}
    />
  );
};
