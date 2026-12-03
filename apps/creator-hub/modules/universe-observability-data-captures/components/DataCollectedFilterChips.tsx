import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import FilterChipList from '@modules/universe-observability/components/FilterChipList';
import useSessionPlacesWithVersions, {
  EMPTY_SESSION_PLACES,
} from '@modules/universe-observability/hooks/useSessionPlacesWithVersions';
import {
  formatClientSessionOperatingSystem,
  formatClientSessionPlaceOption,
  formatClientSessionPlaceVersion,
  formatClientSessionPlatform,
} from '@modules/universe-observability/utils/clientSessionFormatters';
import useDataCollectedLabels from '../hooks/useDataCollectedLabels';
import type { DataCollectedFilters } from '../types/dataCaptureFilters';
import type { DataCaptureSurface } from '../types/dataCaptureRequestFormValues';
import {
  clearDataCollectedFilterChip,
  getDataCollectedFilterChips,
  type DataCollectedFilterChipKey,
} from '../utils/dataCollectedFilterChips';

export type DataCollectedFilterChipsProps = {
  readonly filters: DataCollectedFilters;
  readonly onChange: (filters: DataCollectedFilters) => void;
  readonly onClearRequestKey: () => void;
  readonly requestKey: string | undefined;
  readonly surface: DataCaptureSurface;
  readonly universeId: number;
};

const formatMappedList = <TValue,>(
  values: readonly TValue[],
  formatItem: (value: TValue) => string,
): string => values.map(formatItem).join(', ');

const DataCollectedFilterChips: FC<DataCollectedFilterChipsProps> = ({
  filters,
  onChange,
  onClearRequestKey,
  requestKey,
  surface,
  universeId,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const labels = useDataCollectedLabels();
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { data: places = EMPTY_SESSION_PLACES } = useSessionPlacesWithVersions(universeId);
  const placeLabel = translate(
    translationKey('Label.Dimension.Place', TranslationNamespace.Analytics),
  );
  const placeVersionLabel = translate(
    translationKey('Label.Dimension.PlaceVersion', TranslationNamespace.Analytics),
  );
  const platformLabel = translate(getDimensionRenderer(RAQIV2Dimension.Platform).name);
  const operatingSystemLabel = translate(
    getDimensionRenderer(RAQIV2Dimension.OperatingSystem).name,
  );

  const chips = useMemo(
    () =>
      getDataCollectedFilterChips(
        surface,
        filters,
        {
          placeLabel,
          placeVersionLabel,
          platformLabel,
          operatingSystemLabel,
          memoryCapacityLabel: labels.memoryCapacity,
          sessionDurationLabel: labels.sessionDuration,
          aggFpsLabel: labels.aggFps,
          memoryUsageLabel: labels.memoryUsageAtCapture,
          serverUptimeLabel: labels.serverUptime,
          highMemorySignalLabel: labels.highMemorySignal,
          engineVersionLabel: labels.engineVersion,
          serverTypeLabel: labels.serverType,
          requestKeyLabel: labels.requestKey,
          formatPlaceIds: (placeIds) =>
            formatMappedList(placeIds, (placeId) =>
              formatClientSessionPlaceOption(placeId, places, translationDependencies),
            ),
          formatPlaceVersions: (placeVersions) =>
            formatMappedList(placeVersions, (placeVersion) =>
              formatClientSessionPlaceVersion(placeVersion, translationDependencies),
            ),
          formatPlatforms: (platforms) =>
            formatMappedList(platforms, (platform) =>
              formatClientSessionPlatform(platform, translationDependencies),
            ),
          formatOperatingSystems: (operatingSystems) =>
            formatMappedList(operatingSystems, (operatingSystem) =>
              formatClientSessionOperatingSystem(operatingSystem, translationDependencies),
            ),
          formatEngineVersions: (engineVersions) => engineVersions.join(', '),
          formatServerTypes: (serverTypes) =>
            formatMappedList(serverTypes, (serverType) => labels.serverTypes[serverType]),
        },
        requestKey,
      ),
    [
      filters,
      labels.engineVersion,
      labels.requestKey,
      labels.serverType,
      labels.serverTypes,
      labels.aggFps,
      labels.highMemorySignal,
      labels.memoryCapacity,
      labels.memoryUsageAtCapture,
      labels.serverUptime,
      labels.sessionDuration,
      operatingSystemLabel,
      placeLabel,
      placeVersionLabel,
      places,
      platformLabel,
      requestKey,
      surface,
      translationDependencies,
    ],
  );

  const handleDelete = useCallback(
    (chipKey: DataCollectedFilterChipKey) => {
      if (chipKey === 'requestKey') {
        onClearRequestKey();
        return;
      }
      onChange(clearDataCollectedFilterChip(filters, chipKey));
    },
    [filters, onChange, onClearRequestKey],
  );

  return <FilterChipList chips={chips} onDelete={handleDelete} />;
};

export default DataCollectedFilterChips;
