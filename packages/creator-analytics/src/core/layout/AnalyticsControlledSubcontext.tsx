import React, { type FC, type ReactNode, useCallback, useMemo, useState } from 'react';
import type { SelectionCallback } from '@rbx/analytics-ui';
import { Button } from '@rbx/foundation-ui';
import type { CoreQueryFilter } from '../client/gatewayClient';
import { AnalyticsDateRangeControl } from '../controls/AnalyticsDateRangeControl';
import { AnalyticsFilterStringChoice } from '../controls/FilterControls/AnalyticsFilterStringChoice';
import { useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import { ANALYTICS_TRANSLATION_NAMESPACE } from '../types/metadata';
import {
  AnalyticsDateRangeType,
  type AnalyticsDateRangeType as TAnalyticsDateRangeType,
  type AnalyticsGranularity,
} from '../types/protocol';
import type { CoreComparisonRangeTimeSpec } from '../utils/comparisonRange';
import { calculateDatesFromRangeType } from '../utils/dateRange';

const DEFAULT_MIN_QUERY_START_DATE = new Date('2020-01-01T00:00:00.000Z');
const DEFAULT_SUBCONTEXT_DATE_RANGE_OPTIONS: readonly TAnalyticsDateRangeType[] = [
  AnalyticsDateRangeType.Last7Days,
  AnalyticsDateRangeType.Last28Days,
  AnalyticsDateRangeType.Custom,
];

export const CoreControlledSubcontextType = {
  DimensionFilterAndBreakdownOverride: 'DimensionFilterAndBreakdownOverride',
  TimeRangeOverride: 'TimeRangeOverride',
} as const;
export type CoreControlledSubcontextType =
  (typeof CoreControlledSubcontextType)[keyof typeof CoreControlledSubcontextType];

export const CoreTimeRangeSubcontextMode = {
  DateRangeDropdown: 'DateRangeDropdown',
  ZoomResetOnly: 'ZoomResetOnly',
} as const;
export type CoreTimeRangeSubcontextMode =
  (typeof CoreTimeRangeSubcontextMode)[keyof typeof CoreTimeRangeSubcontextMode];

export type CoreSubcontextExecutionContext = {
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly timeAxisBounds?: readonly [Date, Date] | 'disabled' | null;
};

export type CoreSubcontextControlOption = {
  readonly value: string;
  readonly label: string;
};

export type CoreDimensionSubcontextControlSpec = {
  readonly filterDimension: string;
  readonly isLoading?: boolean;
  readonly errorMessage?: string;
  readonly label: string;
  readonly multiple?: boolean;
  readonly options: readonly CoreSubcontextControlOption[];
  readonly defaultSelectedValues?: readonly string[];
  readonly pinnedValues?: readonly string[];
  readonly breakdownDimensions: readonly string[];
  readonly unfilteredBreakdownDimensions?: readonly string[];
  readonly filterSummaryToDefaultValue?: boolean;
};

export type AnalyticsDimensionSubcontextProps = {
  readonly baseContext: CoreSubcontextExecutionContext;
  readonly controls: readonly CoreDimensionSubcontextControlSpec[];
  readonly onSelectChartRegion?: SelectionCallback<number> | null;
  readonly renderBody: (params: {
    readonly context: CoreSubcontextExecutionContext;
    readonly chartControl: ReactNode;
    readonly onSelectChartRegion: SelectionCallback<number> | null;
    readonly breakdownSummaryFilterOverride?: Readonly<Record<string, readonly string[]>>;
  }) => ReactNode;
};

export const AnalyticsDimensionSubcontext: FC<AnalyticsDimensionSubcontextProps> = ({
  baseContext,
  controls,
  onSelectChartRegion = null,
  renderBody,
}) => {
  const initialSelections = useMemo(
    () =>
      controls.map((ctrl) => {
        const contextFilter = baseContext.filter?.find(
          (f) => f.dimension === ctrl.filterDimension && f.values.length > 0,
        );
        if (contextFilter && ctrl.defaultSelectedValues && ctrl.defaultSelectedValues.length > 0) {
          return [contextFilter.values[0]];
        }
        return ctrl.defaultSelectedValues ? [...ctrl.defaultSelectedValues] : [];
      }),
    [baseContext.filter, controls],
  );

  const resetSignature = useMemo(() => JSON.stringify(initialSelections), [initialSelections]);
  const [selectionState, setSelectionState] = useState<{
    readonly signature: string;
    readonly selections: readonly (readonly string[])[];
  }>(() => ({
    signature: resetSignature,
    selections: initialSelections,
  }));

  const activeSelections =
    selectionState.signature === resetSignature ? selectionState.selections : initialSelections;

  if (selectionState.signature !== resetSignature) {
    setSelectionState({ signature: resetSignature, selections: initialSelections });
  }

  const handleControlChange = useCallback(
    (index: number, nextValues: string[]) => {
      const pinned = controls[index]?.pinnedValues ?? [];
      const merged = [...nextValues, ...pinned.filter((val) => !nextValues.includes(val))];
      setSelectionState((prev) => {
        const nextList = [...prev.selections];
        nextList[index] = merged;
        return { ...prev, selections: nextList };
      });
    },
    [controls],
  );

  const isUnfiltered = !activeSelections.some((sel) => sel.length > 0);

  const resolvedContext = useMemo<CoreSubcontextExecutionContext>(() => {
    if (isUnfiltered) {
      const unfilteredBreakdowns = controls.flatMap(
        (ctrl) => ctrl.unfilteredBreakdownDimensions ?? [],
      );
      return {
        ...baseContext,
        ...(unfilteredBreakdowns.length > 0 ? { breakdown: unfilteredBreakdowns } : {}),
      };
    }

    const breakdownDimensions = controls.flatMap((ctrl) => ctrl.breakdownDimensions);
    const subcontextFilters: CoreQueryFilter[] = [];
    controls.forEach((ctrl, idx) => {
      const selected = activeSelections[idx] ?? [];
      if (selected.length > 0) {
        subcontextFilters.push({ dimension: ctrl.filterDimension, values: [...selected] });
      }
    });

    return {
      ...baseContext,
      ...(breakdownDimensions.length > 0 ? { breakdown: breakdownDimensions } : {}),
      filter: [...subcontextFilters, ...(baseContext.filter ?? [])],
    };
  }, [activeSelections, baseContext, controls, isUnfiltered]);

  const breakdownSummaryFilterOverride = useMemo(() => {
    const out: Record<string, readonly string[]> = {};
    controls.forEach((ctrl) => {
      if (ctrl.filterSummaryToDefaultValue && ctrl.defaultSelectedValues?.length) {
        out[ctrl.filterDimension] = ctrl.defaultSelectedValues;
      }
    });
    return Object.keys(out).length > 0 ? out : undefined;
  }, [controls]);

  const chartControl = useMemo(
    () => (
      <div className='flex wrap items-center gap-small'>
        {controls.map((ctrl, idx) => {
          const labelByValue = new Map(ctrl.options.map((o) => [o.value, o.label]));
          return (
            <AnalyticsFilterStringChoice
              key={ctrl.filterDimension}
              label={ctrl.label}
              isLoading={ctrl.isLoading}
              hasError={Boolean(ctrl.errorMessage)}
              helperText={ctrl.errorMessage}
              multiple={ctrl.multiple ?? false}
              options={ctrl.options.map((o) => o.value)}
              selectedOptions={[...(activeSelections[idx] ?? [])]}
              formatOption={(val) => labelByValue.get(val) ?? val}
              onChange={(next) => handleControlChange(idx, next)}
            />
          );
        })}
      </div>
    ),
    [activeSelections, controls, handleControlChange],
  );

  return (
    <div className='flex flex-col width-full min-width-0'>
      {renderBody({
        context: resolvedContext,
        chartControl,
        onSelectChartRegion,
        breakdownSummaryFilterOverride,
      })}
    </div>
  );
};

export type AnalyticsTimeRangeSubcontextProps = {
  readonly baseContext: CoreSubcontextExecutionContext;
  readonly mode: CoreTimeRangeSubcontextMode;
  readonly dateRangeOptions?: readonly TAnalyticsDateRangeType[];
  readonly defaultDateRangeType?: TAnalyticsDateRangeType;
  readonly granularityByDateRangeOverride?: Readonly<
    Partial<Record<TAnalyticsDateRangeType, AnalyticsGranularity>>
  >;
  readonly minStartDate?: Date;
  readonly onSelectChartRegion?: SelectionCallback<number> | null;
  readonly renderBody: (params: {
    readonly context: CoreSubcontextExecutionContext;
    readonly chartControl: ReactNode;
    readonly onSelectChartRegion: SelectionCallback<number> | null;
  }) => ReactNode;
};

export const AnalyticsTimeRangeSubcontext: FC<AnalyticsTimeRangeSubcontextProps> = ({
  baseContext,
  mode,
  dateRangeOptions = DEFAULT_SUBCONTEXT_DATE_RANGE_OPTIONS,
  defaultDateRangeType = AnalyticsDateRangeType.Last28Days,
  granularityByDateRangeOverride,
  minStartDate = DEFAULT_MIN_QUERY_START_DATE,
  onSelectChartRegion: givenOnSelectChartRegion = null,
  renderBody,
}) => {
  const host = useOptionalAnalyticsHost();
  const [maxEndDate] = useState(() => new Date());

  const [selection, setDropdownState] = useState<{
    readonly rangeType: TAnalyticsDateRangeType;
    readonly startDate: Date;
    readonly endDate: Date;
  } | null>(null);
  const dropdownState = useMemo(
    () =>
      selection ?? {
        rangeType: defaultDateRangeType,
        startDate: baseContext.timeSpec.startTime,
        endDate: baseContext.timeSpec.endTime,
      },
    [selection, defaultDateRangeType, baseContext.timeSpec],
  );

  const [zoomedRange, setZoomedRange] = useState<{
    readonly startDate: Date;
    readonly endDate: Date;
  } | null>(null);

  const handleRangeTypeChange = useCallback(
    (nextRange: TAnalyticsDateRangeType) => {
      if (nextRange === defaultDateRangeType) {
        setDropdownState(null);
        return;
      }
      if (nextRange === AnalyticsDateRangeType.Custom) {
        return;
      }
      setDropdownState({
        rangeType: nextRange,
        ...calculateDatesFromRangeType({
          rangeType: nextRange,
          maxEndDate: new Date(),
          minStartDate,
        }),
      });
    },
    [defaultDateRangeType, minStartDate],
  );

  const handleCustomParams = useCallback((start: Date, end: Date) => {
    setDropdownState({ rangeType: AnalyticsDateRangeType.Custom, startDate: start, endDate: end });
  }, []);

  const handleRegionSelect: SelectionCallback<number> = useCallback(
    ({ minX, maxX }) => {
      if (mode === CoreTimeRangeSubcontextMode.ZoomResetOnly) {
        setZoomedRange({ startDate: new Date(minX), endDate: new Date(maxX) });
        return undefined;
      }
      setDropdownState({
        rangeType: AnalyticsDateRangeType.Custom,
        startDate: new Date(minX),
        endDate: new Date(maxX),
      });
      return givenOnSelectChartRegion?.({ minX, maxX });
    },
    [givenOnSelectChartRegion, mode],
  );

  const resolvedContext = useMemo<CoreSubcontextExecutionContext>(() => {
    if (mode === CoreTimeRangeSubcontextMode.ZoomResetOnly) {
      const startTime = zoomedRange?.startDate ?? baseContext.timeSpec.startTime;
      const endTime = zoomedRange?.endDate ?? baseContext.timeSpec.endTime;
      return {
        ...baseContext,
        timeSpec: zoomedRange
          ? {
              rangeType: AnalyticsDateRangeType.Custom,
              startTime,
              endTime,
            }
          : baseContext.timeSpec,
        timeAxisBounds: [startTime, endTime],
      };
    }

    const granularity =
      granularityByDateRangeOverride?.[dropdownState.rangeType] ?? baseContext.granularity;
    return {
      ...baseContext,
      timeSpec: selection
        ? {
            rangeType: dropdownState.rangeType,
            startTime: dropdownState.startDate,
            endTime: dropdownState.endDate,
          }
        : baseContext.timeSpec,
      granularity,
      timeAxisBounds: [dropdownState.startDate, dropdownState.endDate],
    };
  }, [baseContext, dropdownState, granularityByDateRangeOverride, mode, selection, zoomedRange]);

  const resetLabel = host
    ? host.translate({ key: 'Action.ResetDateRange', namespace: ANALYTICS_TRANSLATION_NAMESPACE })
    : 'Action.ResetDateRange';

  const chartControl =
    mode === CoreTimeRangeSubcontextMode.ZoomResetOnly ? (
      zoomedRange ? (
        <Button size='Small' variant='Standard' onClick={() => setZoomedRange(null)}>
          {resetLabel}
        </Button>
      ) : null
    ) : (
      <div className='min-width-[220px]'>
        <AnalyticsDateRangeControl
          dateRangeOptions={dateRangeOptions}
          rangeType={dropdownState.rangeType}
          startDate={dropdownState.startDate}
          endDate={dropdownState.endDate}
          minStartDate={minStartDate}
          maxEndDate={maxEndDate}
          onChangeRangeType={handleRangeTypeChange}
          onChangeCustomRange={handleCustomParams}
        />
      </div>
    );

  return (
    <div className='flex flex-col width-full min-width-0'>
      {renderBody({
        context: resolvedContext,
        chartControl,
        onSelectChartRegion: handleRegionSelect,
      })}
    </div>
  );
};
