import { useCallback, useMemo, useState } from 'react';
import type { SelectionCallback } from '@rbx/analytics-ui';
import { RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import { useLocalStorage } from '@rbx/react-utilities';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import type { FormattedText } from '@modules/analytics-translations/types';
import FilterStringChoice from '@modules/charts-generic/components/FilterStringChoice';
import AnalyticsConfigChart from '@modules/experience-analytics-shared/components/RAQIV2/AnalyticsConfigChart';
import type { ArbitraryComponentConfig } from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsArbitraryComponent';
import { DeveloperProductNameMapProvider } from '@modules/experience-analytics-shared/context/DeveloperProductNameMapProvider';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import { brandUserSuppliedText } from '@modules/experience-analytics-shared/utils/metricLikeSemantics';
import useCoachmarkSeen from '../../hooks/useCoachmarkSeen';
import type { Placement } from '../../types/placementTypes';
import managedRewardedChartConfigs from '../configs/managedRewardedChartConfigs';
import type { CtrBenchmarkBounds } from '../configs/managedRewardedChartConfigs';
import {
  PLACEMENT_COACHMARK_SEEN_STORAGE_KEY,
  PRODUCT_TYPE_COACHMARK_SEEN_STORAGE_KEY,
} from '../utils';
import AnalyticsCoachmark from './AnalyticsCoachmark';
import type { AnalyticsCoachmarkText } from './AnalyticsCoachmark';

export type RewardItemCtrChartOptions = {
  placements: readonly Placement[];
  title: string;
  placementLabel: FormattedText;
  placementCoachmark: AnalyticsCoachmarkText;
  benchmark?: CtrBenchmarkBounds;
};

type RewardItemCtrChartProps = RewardItemCtrChartOptions & {
  chartContext: RAQIV2ChartContext;
  onSelectChartRegion: SelectionCallback<number> | null;
};

export const RewardItemCtrChart = ({
  placements,
  title,
  placementLabel,
  placementCoachmark,
  benchmark,
  chartContext,
  onSelectChartRegion,
}: RewardItemCtrChartProps) => {
  const placementIds = useMemo(
    () => placements.map((placement) => String(placement.id)),
    [placements],
  );
  const [chosenPlacementId, setChosenPlacementId] = useState<string | undefined>(undefined);
  // Falls back to the first placement until one is picked, and again if the
  // picked one drops out of the list.
  const selectedPlacementId =
    chosenPlacementId !== undefined && placementIds.includes(chosenPlacementId)
      ? chosenPlacementId
      : placementIds[0];
  const selectedPlacement = placements.find(
    (placement) => String(placement.id) === selectedPlacementId,
  );

  const chartConfig = useMemo(
    () =>
      managedRewardedChartConfigs.makeRewardItemCtrChartConfig({
        title,
        benchmark,
        placementId: selectedPlacementId ?? '',
        rewardIds: (selectedPlacement?.rewards ?? []).map((reward) => String(reward.productId)),
      }),
    [benchmark, selectedPlacement, selectedPlacementId, title],
  );

  const formatPlacement = useCallback(
    (placementId: string) => {
      const name = placements.find((placement) => String(placement.id) === placementId)?.name;
      return brandUserSuppliedText(name !== undefined && name !== '' ? name : placementId);
    },
    [placements],
  );

  const handlePlacementChange = useCallback((next: string[]) => {
    if (next.length > 0) {
      setChosenPlacementId(next[0]);
    }
  }, []);

  const [hasSeenProductTypeCoachmark] = useLocalStorage(
    PRODUCT_TYPE_COACHMARK_SEEN_STORAGE_KEY,
    false,
  );
  const [hasSeenPlacementCoachmark, markPlacementCoachmarkSeen] = useCoachmarkSeen(
    PLACEMENT_COACHMARK_SEEN_STORAGE_KEY,
  );

  const chartControl = useMemo(
    () => (
      <AnalyticsCoachmark
        {...placementCoachmark}
        open={hasSeenProductTypeCoachmark && !hasSeenPlacementCoachmark}
        onDismiss={markPlacementCoachmarkSeen}
        position='bottom-end'>
        <FilterStringChoice
          className='min-width-[200px]'
          label={placementLabel}
          selectedOptions={selectedPlacementId !== undefined ? [selectedPlacementId] : []}
          options={placementIds}
          formatOption={formatPlacement}
          onChange={handlePlacementChange}
        />
      </AnalyticsCoachmark>
    ),
    [
      formatPlacement,
      handlePlacementChange,
      hasSeenPlacementCoachmark,
      hasSeenProductTypeCoachmark,
      placementCoachmark,
      placementIds,
      placementLabel,
      selectedPlacementId,
      markPlacementCoachmarkSeen,
    ],
  );

  // Names the chart lines, which would otherwise show the raw reward id.
  const rewardNamesMap = useMemo(
    () =>
      new Map(
        (selectedPlacement?.rewards ?? [])
          .filter((reward) => reward.name !== '')
          .map((reward) => [String(reward.productId), reward.name]),
      ),
    [selectedPlacement],
  );

  return (
    <DeveloperProductNameMapProvider namesMap={rewardNamesMap}>
      <AnalyticsConfigChart
        chartConfig={chartConfig}
        chartContext={chartContext}
        onSelectChartRegion={onSelectChartRegion}
        chartControl={chartControl}
      />
    </DeveloperProductNameMapProvider>
  );
};

// A non-generic component because the placement picker is local to this chart
// rather than a page filter: reward items are configured per placement, so the
// chart shows one placement at a time while the rest of the page covers all of
// the product type's placements.
export const makeRewardItemCtrChartComponentConfig = (
  options: RewardItemCtrChartOptions,
): ArbitraryComponentConfig => ({
  type: AnalyticsComponentType.NonGeneric,
  metrics: [RAQIV2Metric.AdsPublisherReportingVideo2DConversionRate],
  renderer: {
    type: 'withChartContext',
    render: (chartContext, onSelectChartRegion) => (
      <RewardItemCtrChart
        {...options}
        chartContext={chartContext}
        onSelectChartRegion={onSelectChartRegion}
      />
    ),
  },
});
