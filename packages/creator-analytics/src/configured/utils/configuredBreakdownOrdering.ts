import type {
  RAQIV2DimensionDisplayConfig,
  TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import type { AnalyticsQueryGatewayAPIBreakdownValue } from '../../core/client/gatewayClient';
import {
  getCoreVisibleDimensionOptions,
  makeCoreBreakdownOrderingComparator,
  type CoreBreakdownOrderingItem,
} from '../../core/utils/breakdownOrdering';
import {
  resolveConfiguredDimensionValues,
  resolveDimensionMetadata,
} from '../resolvers/resolveDimensionMetadata';

export const makeConfiguredBreakdownOrderingComparator = <TItem extends CoreBreakdownOrderingItem>({
  items,
  dimensions,
  getAggregateValue,
  onUnsupportedRemainingSort,
}: {
  readonly items: readonly TItem[];
  readonly dimensions: readonly TRAQIV2Dimension[];
  readonly getAggregateValue?: (item: TItem) => number;
  readonly onUnsupportedRemainingSort?: (message: string) => void;
}): ((a: TItem, b: TItem) => number) =>
  makeCoreBreakdownOrderingComparator({
    items,
    dimensions,
    resolveOrdering: (dimension) => resolveDimensionMetadata(dimension).breakdownOrdering,
    getAggregateValue,
    onUnsupportedRemainingSort,
  });

export const getConfiguredVisibleDimensionOptions = <TDimension extends TRAQIV2Dimension>(
  config: (typeof RAQIV2DimensionDisplayConfig)[TDimension],
  dataValues: readonly AnalyticsQueryGatewayAPIBreakdownValue[] | undefined,
  options: {
    readonly onlyFilterSupportedValues?: boolean;
    readonly supportedValues?: readonly string[];
    readonly onUnsupportedRemainingSort?: (message: string) => void;
  } = {},
): string[] => {
  return getCoreVisibleDimensionOptions(
    {
      valueType: config.valueType,
      values: resolveConfiguredDimensionValues(config),
      breakdownOrdering: config.breakdownOrdering,
    },
    dataValues,
    options,
  );
};
