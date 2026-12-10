'use memo';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import { isTcsNoticeEnabled } from '@generated/flags/creatorPlatform';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import coreContentClient from '@modules/clients/coreContent';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import type { UnifiedAlertItem } from '@modules/unified-alerts/types';
import { ExperienceOverviewAlertId } from '../ExperienceOverviewAlertIds';

// Dismissing the banner snoozes it on this browser for a day.
export const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000;

export const getSnoozeStorageKey = (universeId: number) =>
  `tcsTextLimitedNoticeSnoozedAt:${universeId}`;

// Switch to AudienceReachNoticeKeyEnum.TextLimited from @rbx/client-core-content-api/v1 once the
// client is republished with it.
const TEXT_LIMITED_NOTICE_KEY = 'textLimited';

// Its own key: the Manage Audience page caches this endpoint under ['coreContent', 'audienceReach']
// through @rbx/creator-publishing, which stores dates as strings, while this client parses them into
// Date objects. Sharing the key would hand that page data in the wrong shape.
export const tcsAudienceReachQueryKey = (universeId: number) =>
  ['tcsTextLimitedNotice', 'audienceReach', universeId] as const;

/**
 * TEMPORARY (TCS, remove with the isTcsNoticeEnabled flag): asks creators of a text-limited
 * experience to rate-limit player-written text that isn't chat. Core-content's audience reach
 * decides which experiences are text-limited.
 */
const useGetTcsTextSubmissionLimitAlertItem = (): UnifiedAlertItem | null => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const { ready: isNoticeFlagReady, value: isNoticeEnabled } = useFlag(isTcsNoticeEnabled);
  const isNoticeOn = isNoticeFlagReady && isNoticeEnabled && universeId > 0;
  // The left navigation already loads this experience's permissions, so this normally reads the
  // cache. A failed refresh keeps the cached permissions, so also require the latest one to succeed.
  const { data: permissions, isSuccess: isPermissionsSuccess } = useUniversePermissions(
    isNoticeOn ? universeId : undefined,
  );
  // Audience reach returns 403 without publish or view-analytics access, so only those users ask.
  const canCheckTextLimit =
    isNoticeOn &&
    isPermissionsSuccess &&
    (permissions.canPublish === true || permissions.canViewAnalytics === true);
  const { data: audienceReach, isSuccess: isAudienceReachSuccess } = useQuery({
    queryKey: tcsAudienceReachQueryKey(universeId),
    queryFn: () => coreContentClient.coreContentGetUniverseAudienceReach({ universeId }),
    enabled: canCheckTextLimit,
  });
  // A disabled query still returns earlier cached data, so the gate must hold now too. A failed
  // refetch keeps the previous data, so also require the latest request to succeed.
  const showBanner =
    canCheckTextLimit &&
    isAudienceReachSuccess &&
    audienceReach.notices.some((notice) => {
      const noticeKey: string = notice.key;
      return noticeKey === TEXT_LIMITED_NOTICE_KEY;
    });
  const [snoozedAt, setSnoozedAt] = useLocalStorage<unknown>(getSnoozeStorageKey(universeId), null);
  // Ignore anything that isn't a past timestamp, so a bad stored value can't hide the banner.
  // oxlint-disable-next-line react/purity -- the snooze is intentionally checked against the current time at render
  const snoozeAge = typeof snoozedAt === 'number' ? Date.now() - snoozedAt : Number.NaN;
  const isSnoozed = snoozeAge >= 0 && snoozeAge < SNOOZE_DURATION_MS;

  return useMemo((): UnifiedAlertItem | null => {
    if (!showBanner || isSnoozed) {
      return null;
    }

    return {
      id: ExperienceOverviewAlertId.TcsTextSubmissionLimit,
      title: translate(translationKey('Heading.TcsTextLimited', TranslationNamespace.Creations)),
      description: translate(
        translationKey('Description.TcsTextLimited', TranslationNamespace.Creations),
      ),
      severity: 'Warning',
      learnMoreLink: creatorHub.docs.getTemporaryLimitsUrl(),
      learnMoreText: translate(
        translationKey('Action.ViewDetails', TranslationNamespace.Creations),
      ),
      dismissible: true,
      onDismiss: () => setSnoozedAt(Date.now()),
      trackingParams: { universeId: universeId.toString() },
    };
  }, [isSnoozed, setSnoozedAt, showBanner, translate, universeId]);
};

export default useGetTcsTextSubmissionLimitAlertItem;
