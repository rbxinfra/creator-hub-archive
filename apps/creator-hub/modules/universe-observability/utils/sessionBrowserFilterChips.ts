import type { ClientSessionExitReason } from '../types/ClientSessionExitReason';
import {
  SessionFilterFormSchema,
  type SessionFilterFormValues,
  type SessionFilters,
} from '../types/Filters';
import type { OperatingSystem } from '../types/OperatingSystem';
import type { Platform } from '../types/Platform';
import { formatListChip, formatRangeChip, formatScalarChip } from './filterChipFormatters';

export type SessionBrowserFilterChipKey = keyof SessionFilterFormValues;

export type SessionBrowserFilterChipDescriptor = {
  readonly key: SessionBrowserFilterChipKey;
  readonly label: string;
};

export type SessionBrowserFilterChipLabels = {
  readonly placeLabel: string;
  readonly placeVersionLabel: string;
  readonly funnelEventsLabel: string;
  readonly largestFunnelStepLabel: string;
  readonly customEventsLabel: string;
  readonly hasPlayerSupportRequestLabel: string;
  readonly hasSessionLogLabel: string;
  readonly platformLabel: string;
  readonly operatingSystemLabel: string;
  readonly deviceRamLabel: string;
  readonly durationLabel: string;
  readonly minFpsLabel: string;
  readonly usedMemoryLabel: string;
  readonly exitReasonLabel: string;
  readonly sessionIdsLabel: string;
  readonly formatPlaceIds: (placeIds: readonly string[]) => string;
  readonly formatPlaceVersions: (placeVersions: readonly number[]) => string;
  readonly formatEventTags: (tags: readonly string[]) => string;
  readonly formatPlatforms: (platforms: readonly Platform[]) => string;
  readonly formatOperatingSystems: (operatingSystems: readonly OperatingSystem[]) => string;
  readonly formatExitReasons: (exitReasons: readonly ClientSessionExitReason[]) => string;
};

const formatSessionIds = (sessionIds: readonly string[]): string => sessionIds.join(', ');

export const getSessionBrowserFilterChipDescriptors = (
  filters: SessionFilterFormValues,
  labels: SessionBrowserFilterChipLabels,
): readonly SessionBrowserFilterChipDescriptor[] => {
  const chips: SessionBrowserFilterChipDescriptor[] = [];
  const pushChip = (key: SessionBrowserFilterChipKey, label: string | undefined): void => {
    if (label !== undefined) {
      chips.push({ key, label });
    }
  };

  pushChip(
    'sessionIds',
    formatListChip(labels.sessionIdsLabel, filters.sessionIds, formatSessionIds),
  );

  pushChip('placeIds', formatListChip(labels.placeLabel, filters.placeIds, labels.formatPlaceIds));
  pushChip(
    'placeVersions',
    formatListChip(labels.placeVersionLabel, filters.placeVersions, labels.formatPlaceVersions),
  );
  pushChip('funnelName', formatScalarChip(labels.funnelEventsLabel, filters.funnelName));
  pushChip('largestStep', formatScalarChip(labels.largestFunnelStepLabel, filters.largestStep));
  pushChip(
    'customEventNames',
    formatListChip(labels.customEventsLabel, filters.customEventNames, labels.formatEventTags),
  );
  if (filters.hasPlayerSupportRequest === true) {
    chips.push({ key: 'hasPlayerSupportRequest', label: labels.hasPlayerSupportRequestLabel });
  }
  if (filters.hasSessionLog === true) {
    chips.push({ key: 'hasSessionLog', label: labels.hasSessionLogLabel });
  }
  pushChip(
    'platforms',
    formatListChip(labels.platformLabel, filters.platforms, labels.formatPlatforms),
  );
  pushChip(
    'operatingSystems',
    formatListChip(
      labels.operatingSystemLabel,
      filters.operatingSystems,
      labels.formatOperatingSystems,
    ),
  );
  pushChip(
    'clientDeviceRamMegabytes',
    formatRangeChip(labels.deviceRamLabel, filters.clientDeviceRamMegabytes),
  );
  pushChip('durationMinutes', formatRangeChip(labels.durationLabel, filters.durationMinutes));
  pushChip('minFps', formatRangeChip(labels.minFpsLabel, filters.minFps));
  pushChip(
    'clientUsedMemoryMegabytes',
    formatRangeChip(labels.usedMemoryLabel, filters.clientUsedMemoryMegabytes),
  );
  pushChip(
    'exitReasons',
    formatListChip(labels.exitReasonLabel, filters.exitReasons, labels.formatExitReasons),
  );

  return chips;
};

const omitDrawerField = (
  filters: SessionFilters,
  key: keyof SessionFilterFormValues,
): SessionFilters => {
  const { [key]: _removed, ...rest } = filters;
  return rest;
};

export const clearSessionBrowserFilterChip = (
  filters: SessionFilters,
  chipKey: SessionBrowserFilterChipKey,
): SessionFilters => {
  let remaining = SessionFilterFormSchema.parse(filters);
  if (chipKey === 'placeIds') {
    remaining = omitDrawerField(remaining, 'placeIds');
    remaining = omitDrawerField(remaining, 'placeVersions');
  } else if (chipKey === 'funnelName') {
    remaining = omitDrawerField(remaining, 'funnelName');
    remaining = omitDrawerField(remaining, 'largestStep');
  } else if (chipKey === 'hasSessionLog') {
    // Session logs are filtered on by default, so dropping the field would reapply the filter.
    remaining = { ...remaining, hasSessionLog: false };
  } else {
    remaining = omitDrawerField(remaining, chipKey);
  }

  return SessionFilterFormSchema.parse(remaining);
};
