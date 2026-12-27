import type { FilterChipItem } from '@modules/universe-observability/components/FilterChipList';
import type { OperatingSystem } from '@modules/universe-observability/types/OperatingSystem';
import type { Platform } from '@modules/universe-observability/types/Platform';
import {
  formatListChip,
  formatRangeChip,
  formatScalarChip,
} from '@modules/universe-observability/utils/filterChipFormatters';
import type { CaptureServerType } from '../types/dataCapture';
import {
  DataCollectedFilterFormSchema,
  dataCollectedFiltersToFormValues,
  type DataCollectedFilters,
} from '../types/dataCaptureFilters';
import {
  DataCaptureSurface,
  type DataCaptureSurface as DataCaptureSurfaceValue,
} from '../types/dataCaptureRequestFormValues';

export type DataCollectedFilterChipKey =
  | 'requestKey'
  | 'placeIds'
  | 'placeVersions'
  | 'platforms'
  | 'operatingSystems'
  | 'memoryCapacityMb'
  | 'sessionDurationMinutes'
  | 'aggFps'
  | 'memoryUsagePercentage'
  | 'uptimeMinutes'
  | 'targetingHighMemorySignal'
  | 'engineVersions'
  | 'serverTypes';

export type DataCollectedFilterChipLabels = {
  readonly placeLabel: string;
  readonly placeVersionLabel: string;
  readonly platformLabel: string;
  readonly operatingSystemLabel: string;
  readonly memoryCapacityLabel: string;
  readonly sessionDurationLabel: string;
  readonly aggFpsLabel: string;
  readonly memoryUsageLabel: string;
  readonly serverUptimeLabel: string;
  readonly highMemorySignalLabel: string;
  readonly engineVersionLabel: string;
  readonly serverTypeLabel: string;
  readonly requestKeyLabel: string;
  readonly formatPlaceIds: (placeIds: readonly string[]) => string;
  readonly formatPlaceVersions: (placeVersions: readonly number[]) => string;
  readonly formatPlatforms: (platforms: readonly Platform[]) => string;
  readonly formatOperatingSystems: (operatingSystems: readonly OperatingSystem[]) => string;
  readonly formatEngineVersions: (engineVersions: readonly string[]) => string;
  readonly formatServerTypes: (serverTypes: readonly CaptureServerType[]) => string;
};

export type DataCollectedFilterFieldChipKey = Exclude<DataCollectedFilterChipKey, 'requestKey'>;

export const getDataCollectedFilterChips = (
  surface: DataCaptureSurfaceValue,
  filters: DataCollectedFilters,
  labels: DataCollectedFilterChipLabels,
  requestKey?: string,
): readonly FilterChipItem<DataCollectedFilterChipKey>[] => {
  const chips: FilterChipItem<DataCollectedFilterChipKey>[] = [];
  const push = (key: DataCollectedFilterChipKey, label: string | undefined) => {
    if (label !== undefined) {
      chips.push({ key, label });
    }
  };
  push('requestKey', formatScalarChip(labels.requestKeyLabel, requestKey));
  push('placeIds', formatListChip(labels.placeLabel, filters.placeIds, labels.formatPlaceIds));
  push(
    'placeVersions',
    formatListChip(labels.placeVersionLabel, filters.placeVersions, labels.formatPlaceVersions),
  );
  push('aggFps', formatRangeChip(labels.aggFpsLabel, filters.aggFps));
  push(
    'memoryUsagePercentage',
    formatRangeChip(labels.memoryUsageLabel, filters.memoryUsagePercentage),
  );
  if (surface === DataCaptureSurface.Client) {
    push(
      'platforms',
      formatListChip(labels.platformLabel, filters.platforms, labels.formatPlatforms),
    );
    push(
      'operatingSystems',
      formatListChip(
        labels.operatingSystemLabel,
        filters.operatingSystems,
        labels.formatOperatingSystems,
      ),
    );
    push('memoryCapacityMb', formatRangeChip(labels.memoryCapacityLabel, filters.memoryCapacityMb));
    push(
      'sessionDurationMinutes',
      formatRangeChip(labels.sessionDurationLabel, filters.sessionDurationMinutes),
    );
    return chips;
  }
  push(
    'serverTypes',
    formatListChip(labels.serverTypeLabel, filters.serverTypes, labels.formatServerTypes),
  );
  push('uptimeMinutes', formatRangeChip(labels.serverUptimeLabel, filters.uptimeMinutes));
  if (filters.targetingHighMemorySignal === true) {
    chips.push({ key: 'targetingHighMemorySignal', label: labels.highMemorySignalLabel });
  }
  push(
    'engineVersions',
    formatListChip(labels.engineVersionLabel, filters.engineVersions, labels.formatEngineVersions),
  );
  return chips;
};

export const clearDataCollectedFilterChip = (
  filters: DataCollectedFilters,
  chipKey: DataCollectedFilterFieldChipKey,
): DataCollectedFilters => {
  const formValues = dataCollectedFiltersToFormValues(filters);
  if (chipKey === 'placeIds') {
    formValues.placeIds = [];
    formValues.placeVersions = [];
  } else if (chipKey === 'placeVersions') {
    formValues.placeVersions = [];
  } else if (chipKey === 'platforms') {
    formValues.platforms = [];
  } else if (chipKey === 'operatingSystems') {
    formValues.operatingSystems = [];
  } else if (chipKey === 'engineVersions') {
    formValues.engineVersions = [];
  } else if (chipKey === 'serverTypes') {
    formValues.serverTypes = [];
  } else if (chipKey === 'targetingHighMemorySignal') {
    formValues.targetingHighMemorySignal = false;
  } else if (chipKey === 'memoryCapacityMb') {
    formValues.memoryCapacityMb = {};
  } else if (chipKey === 'sessionDurationMinutes') {
    formValues.sessionDurationMinutes = {};
  } else if (chipKey === 'aggFps') {
    formValues.aggFps = {};
  } else if (chipKey === 'memoryUsagePercentage') {
    formValues.memoryUsagePercentage = {};
  } else {
    formValues.uptimeMinutes = {};
  }
  return DataCollectedFilterFormSchema.parse(formValues);
};
