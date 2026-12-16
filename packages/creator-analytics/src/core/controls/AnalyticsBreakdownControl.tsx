import React, { type FC, useCallback, useMemo } from 'react';
import { useAnalyticsSurfaceState } from '../state/AnalyticsSurfaceStateScope';
import {
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
  type DimensionMetadata,
} from '../types/metadata';
import { FoundationLikeMultiSelect } from './FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from './FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import { useControlTranslation } from './useControlTranslation';

// Not a dimension ID (even if a host defines a dimension literally named None).
export const NO_BREAKDOWN_SENTINEL = '$__NONE__$';

export type CoreBreakdownDimensionItem = {
  readonly id: string;
  readonly label: string;
};

export type AnalyticsBreakdownControlProps = {
  readonly dimensions: readonly CoreBreakdownDimensionItem[];
  readonly selectedBreakdown: readonly string[];
  readonly unfilteredBreakdown?: readonly string[];
  readonly onChangeBreakdown: (nextBreakdown: string[]) => void;
  readonly resolveUnsupportedDimensionLabel?: (dimensionId: string) => string;
  readonly isHiddenUnsupportedDimension?: (dimensionId: string) => boolean;
  readonly isSupportedDimensionValue?: (dimensionId: string) => boolean;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
  readonly className?: string;
  readonly minMenuWidth?: number;
};

const EMPTY_STRING_LIST: readonly string[] = [];

export const AnalyticsBreakdownControl: FC<AnalyticsBreakdownControlProps> = ({
  dimensions,
  selectedBreakdown,
  unfilteredBreakdown = EMPTY_STRING_LIST,
  onChangeBreakdown,
  resolveUnsupportedDimensionLabel,
  isHiddenUnsupportedDimension,
  isSupportedDimensionValue,
  translateLabel,
  className,
  minMenuWidth,
}) => {
  const { translate } = useControlTranslation(translateLabel);

  const noneLabel = translate({ key: 'Label.None', namespace: ANALYTICS_NAMESPACE });
  const controlLabel = translate({
    key: 'Label.Control.Breakdown',
    namespace: ANALYTICS_NAMESPACE,
  });

  const labelByDimensionId = useMemo(() => {
    const map = new Map<string, string>();
    dimensions.forEach((dim) => {
      map.set(dim.id, dim.label);
    });
    return map;
  }, [dimensions]);

  const unsupportedBreakdown = useMemo(
    () =>
      unfilteredBreakdown.filter(
        (dimensionId) =>
          !labelByDimensionId.has(dimensionId) && !isHiddenUnsupportedDimension?.(dimensionId),
      ),
    [unfilteredBreakdown, labelByDimensionId, isHiddenUnsupportedDimension],
  );

  const isDimensionSelectable = useCallback(
    (value: string): boolean => {
      if (isSupportedDimensionValue) {
        return isSupportedDimensionValue(value);
      }
      return labelByDimensionId.has(value);
    },
    [isSupportedDimensionValue, labelByDimensionId],
  );

  const getOptionLabel = useCallback(
    (value: string): string => {
      if (value === NO_BREAKDOWN_SENTINEL) {
        return noneLabel;
      }
      const known = labelByDimensionId.get(value);
      if (known !== undefined) {
        return known;
      }
      if (resolveUnsupportedDimensionLabel) {
        return resolveUnsupportedDimensionLabel(value);
      }
      return value;
    },
    [labelByDimensionId, noneLabel, resolveUnsupportedDimensionLabel],
  );

  const breakdownMenuItems = useMemo(() => {
    const items = [
      <MenuItem key={NO_BREAKDOWN_SENTINEL} value={NO_BREAKDOWN_SENTINEL} title={noneLabel} />,
      ...dimensions.map((dim) => <MenuItem key={dim.id} value={dim.id} title={dim.label} />),
    ];
    unsupportedBreakdown.forEach((dimensionId) => {
      items.push(
        <MenuItem
          key={dimensionId}
          value={dimensionId}
          title={getOptionLabel(dimensionId)}
          disabled
        />,
      );
    });
    return items;
  }, [dimensions, getOptionLabel, noneLabel, unsupportedBreakdown]);

  const handleBreakdownChange = useCallback(
    (nextValues: string[]) => {
      const latestValue = nextValues.at(-1);
      if (!latestValue || latestValue === NO_BREAKDOWN_SENTINEL) {
        onChangeBreakdown([]);
        return;
      }
      const nextDimension = nextValues
        .toReversed()
        .filter((value) => value !== NO_BREAKDOWN_SENTINEL)
        .find((value) => isDimensionSelectable(value));
      if (nextDimension) {
        onChangeBreakdown([nextDimension]);
      }
    },
    [isDimensionSelectable, onChangeBreakdown],
  );

  const selectedValue = selectedBreakdown[0] ?? NO_BREAKDOWN_SENTINEL;
  const selectedValueArray = useMemo(() => [selectedValue], [selectedValue]);

  const formatValue = useCallback(
    ([value]: string[]) => {
      if (!value) {
        return '';
      }
      return getOptionLabel(value);
    },
    [getOptionLabel],
  );

  return (
    <FoundationLikeMultiSelect
      className={className}
      minMenuWidth={minMenuWidth}
      label={controlLabel}
      size='Medium'
      placeholder={controlLabel}
      value={selectedValueArray}
      onValueChange={handleBreakdownChange}
      formatValue={formatValue}>
      <Menu>
        <MenuSection>{breakdownMenuItems}</MenuSection>
      </Menu>
    </FoundationLikeMultiSelect>
  );
};

export const AnalyticsSurfaceBreakdownControl: FC<{
  readonly dimensions: readonly Pick<DimensionMetadata, 'id' | 'name'>[];
  readonly className?: string;
  readonly minMenuWidth?: number;
}> = ({ dimensions, ...menuProps }) => {
  const { translate } = useControlTranslation();
  const { breakdown, setBreakdown } = useAnalyticsSurfaceState();

  const items = useMemo<CoreBreakdownDimensionItem[]>(
    () =>
      dimensions.map((dim) => ({
        id: dim.id,
        label: translate(dim.name),
      })),
    [dimensions, translate],
  );

  return (
    <AnalyticsBreakdownControl
      dimensions={items}
      selectedBreakdown={breakdown}
      onChangeBreakdown={setBreakdown}
      {...menuProps}
    />
  );
};
