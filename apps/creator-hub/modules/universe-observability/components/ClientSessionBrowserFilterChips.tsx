import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useClientSessionDataAvailabilityLabels from '../hooks/useClientSessionDataAvailabilityLabels';
import useClientSessionStatusLabels from '../hooks/useClientSessionStatusLabels';
import useSessionBrowserFilterLabels from '../hooks/useSessionBrowserFilterLabels';
import useSessionPlacesWithVersions, {
  EMPTY_SESSION_PLACES,
} from '../hooks/useSessionPlacesWithVersions';
import type { ClientSessionExitReason } from '../types/ClientSessionExitReason';
import { type DataAvailability, getDataAvailabilityOptionLabels } from '../types/DataAvailability';
import type { SessionFilters } from '../types/Filters';
import type { OperatingSystem } from '../types/OperatingSystem';
import type { Platform } from '../types/Platform';
import {
  formatClientSessionOperatingSystem,
  formatClientSessionPlaceOption,
  formatClientSessionPlaceVersion,
  formatClientSessionPlatform,
} from '../utils/clientSessionFormatters';
import {
  clearSessionBrowserFilterChip,
  getSessionBrowserFilterChipDescriptors,
  type SessionBrowserFilterChipKey,
} from '../utils/sessionBrowserFilterChips';
import FilterChipList from './FilterChipList';

export type ClientSessionBrowserFilterChipsProps = {
  readonly universeId: number;
  readonly filters: SessionFilters;
  readonly isDataAvailabilityEnabled?: boolean;
  readonly onChange: (filters: SessionFilters) => void;
};

function formatMappedList<T>(values: readonly T[], formatItem: (value: T) => string): string {
  return values.map(formatItem).join(', ');
}

const formatEventTags = (tags: readonly string[]): string => tags.join(', ');

const ClientSessionBrowserFilterChips: FC<ClientSessionBrowserFilterChipsProps> = ({
  universeId,
  filters,
  isDataAvailabilityEnabled = false,
  onChange,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const dataAvailabilityLabels = useClientSessionDataAvailabilityLabels();
  const translationDependencies = useRAQIV2TranslationDependencies();
  const statusLabels = useClientSessionStatusLabels();
  const {
    funnelEventsLabel,
    largestFunnelStepLabel,
    customEventsLabel,
    hasPlayerSupportRequestLabel,
    hasSessionLogLabel,
    deviceRamLabel,
    durationLabel,
    minFpsLabel,
    usedMemoryLabel,
    exitReasonLabel,
    sessionIdsLabel,
  } = useSessionBrowserFilterLabels();
  const { data: places = EMPTY_SESSION_PLACES } = useSessionPlacesWithVersions(universeId);
  const platformRenderer = getDimensionRenderer(RAQIV2Dimension.Platform);
  const operatingSystemRenderer = getDimensionRenderer(RAQIV2Dimension.OperatingSystem);

  const placeLabel = translate(
    translationKey('Label.Dimension.Place', TranslationNamespace.Analytics),
  );
  const placeVersionLabel = translate(
    translationKey('Label.Dimension.PlaceVersion', TranslationNamespace.Analytics),
  );
  const platformLabel = translate(platformRenderer.name);
  const operatingSystemLabel = translate(operatingSystemRenderer.name);

  const formatPlaceIds = useCallback(
    (placeIds: readonly string[]) =>
      formatMappedList(placeIds, (placeId) =>
        formatClientSessionPlaceOption(placeId, places, translationDependencies),
      ),
    [places, translationDependencies],
  );

  const formatPlaceVersions = useCallback(
    (placeVersions: readonly number[]) =>
      formatMappedList(placeVersions, (placeVersion) =>
        formatClientSessionPlaceVersion(placeVersion, translationDependencies),
      ),
    [translationDependencies],
  );

  const formatPlatforms = useCallback(
    (platforms: readonly Platform[]) =>
      formatMappedList(platforms, (platform) =>
        formatClientSessionPlatform(platform, translationDependencies),
      ),
    [translationDependencies],
  );

  const formatOperatingSystems = useCallback(
    (operatingSystems: readonly OperatingSystem[]) =>
      formatMappedList(operatingSystems, (operatingSystem) =>
        formatClientSessionOperatingSystem(operatingSystem, translationDependencies),
      ),
    [translationDependencies],
  );

  const formatExitReasons = useCallback(
    (exitReasons: readonly ClientSessionExitReason[]) =>
      formatMappedList(exitReasons, (exitReason) => statusLabels[exitReason]),
    [statusLabels],
  );

  const formatDataAvailability = useCallback(
    (options: readonly DataAvailability[]) => {
      const optionLabels = getDataAvailabilityOptionLabels(dataAvailabilityLabels);
      return formatMappedList(options, (option) => optionLabels[option]);
    },
    [dataAvailabilityLabels],
  );

  const chips = useMemo(
    () =>
      getSessionBrowserFilterChipDescriptors(filters, {
        placeLabel,
        placeVersionLabel,
        funnelEventsLabel,
        largestFunnelStepLabel,
        customEventsLabel,
        hasPlayerSupportRequestLabel,
        hasSessionLogLabel,
        platformLabel,
        operatingSystemLabel,
        deviceRamLabel,
        durationLabel,
        minFpsLabel,
        usedMemoryLabel,
        exitReasonLabel,
        sessionIdsLabel,
        formatPlaceIds,
        formatPlaceVersions,
        formatEventTags,
        formatPlatforms,
        formatOperatingSystems,
        formatExitReasons,
        isDataAvailabilityEnabled,
        dataAvailabilityLabel: dataAvailabilityLabels.browserColumn,
        formatDataAvailability,
      }),
    [
      dataAvailabilityLabels.browserColumn,
      deviceRamLabel,
      formatDataAvailability,
      isDataAvailabilityEnabled,
      durationLabel,
      exitReasonLabel,
      filters,
      sessionIdsLabel,
      formatExitReasons,
      formatOperatingSystems,
      formatPlaceIds,
      formatPlaceVersions,
      formatPlatforms,
      funnelEventsLabel,
      largestFunnelStepLabel,
      customEventsLabel,
      hasPlayerSupportRequestLabel,
      hasSessionLogLabel,
      minFpsLabel,
      operatingSystemLabel,
      placeLabel,
      placeVersionLabel,
      platformLabel,
      usedMemoryLabel,
    ],
  );

  const handleDelete = useCallback(
    (chipKey: SessionBrowserFilterChipKey) => {
      onChange(clearSessionBrowserFilterChip(filters, chipKey));
    },
    [filters, onChange],
  );

  return <FilterChipList chips={chips} onDelete={handleDelete} />;
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserFilterChips, [
  TranslationNamespace.Analytics,
  TranslationNamespace.ServerManagement,
]);
