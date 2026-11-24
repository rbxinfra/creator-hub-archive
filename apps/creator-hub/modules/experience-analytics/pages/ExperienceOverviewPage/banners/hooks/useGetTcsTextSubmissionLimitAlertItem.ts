'use memo';

import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useTcsNeedsAttention from '@modules/creations/common/hooks/useTcsNeedsAttention';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import type { UnifiedAlertItem } from '@modules/unified-alerts/types';
import { ExperienceOverviewAlertId } from '../ExperienceOverviewAlertIds';

// Dismissing the banner snoozes it on this browser for a day.
export const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000;

export const getSnoozeStorageKey = (universeId: number) =>
  `tcsTextSubmissionLimitSnoozedAt:${universeId}`;

/**
 * TEMPORARY (TCS, remove with the showNeedsAttentionStatus flag): asks creators with edit access
 * to a targeted experience to rate-limit player-written text that isn't chat.
 */
const useGetTcsTextSubmissionLimitAlertItem = (): UnifiedAlertItem | null => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  // The left navigation already loads this experience's permissions, so the edit check normally
  // reads the cache.
  const showBanner = useTcsNeedsAttention(universeId);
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
      title: translate(
        translationKey('Heading.TcsTextSubmissionLimitReminder', TranslationNamespace.Creations),
      ),
      description: translate(
        translationKey('Description.TcsTextSubmissionLimit', TranslationNamespace.Creations),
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
