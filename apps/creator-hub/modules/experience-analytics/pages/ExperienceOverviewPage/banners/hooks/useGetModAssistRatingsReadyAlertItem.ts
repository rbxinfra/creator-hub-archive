'use memo';

import { useMemo } from 'react';
import {
  useModeratorAssistance,
  useQuestionnaireStatus,
  useUniverseEligibility,
} from '@rbx/creator-publishing/Questionnaire';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { enableProposedIarcQuestionnaire } from '@generated/flags/contentSuitability';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { EligibilityType } from '@modules/clients/experienceQuestionnaire';
import useQuestionnaireV2Gate from '@modules/experience-questionnaire/hooks/useQuestionnaireV2Gate';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import type { UnifiedAlertItem } from '@modules/unified-alerts/types';
import { ExperienceOverviewAlertId } from '../ExperienceOverviewAlertIds';

const useGetModAssistRatingsReadyAlertItem = (): UnifiedAlertItem | null => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { gameDetails, canConfigure } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const universeName = gameDetails?.name;

  // The gates in front of the content-rating page's proposal, so the CTA never lands on a page
  // without it. The page's own checks are asked only once there is a proposal to point to.
  const { shouldUseV2 } = useQuestionnaireV2Gate();
  const { value: isProposedEnabled } = useFlag(enableProposedIarcQuestionnaire);
  const canLookUpReview =
    process.env.buildTarget !== 'luobu' &&
    universeId > 0 &&
    canConfigure === true &&
    shouldUseV2 &&
    isProposedEnabled === true;
  // The service also requires publish access, which configure access doesn't imply. If the
  // lookup fails without an answer, send the request and let the service decide.
  const { data: permissions, isError: isPermissionsError } = useUniversePermissions(
    canLookUpReview ? universeId : undefined,
  );
  const { data: review } = useModeratorAssistance(universeId, {
    enabled:
      canLookUpReview && (permissions ? permissions.canPublish === true : isPermissionsError),
  });
  const isAwaitingAcceptance =
    review?.status === 'awaiting_acceptance' &&
    !!review.iarcQuestionnaireId &&
    !!review.robloxQuestionnaireId;
  const { data: questionnaireStatus } = useQuestionnaireStatus({ enabled: isAwaitingAcceptance });
  const { data: universeEligibility } = useUniverseEligibility(
    isAwaitingAcceptance ? universeId : undefined,
  );
  const canOpenContentRating =
    questionnaireStatus?.isEnabled === true &&
    universeEligibility?.eligibility !== undefined &&
    universeEligibility.eligibility !== EligibilityType.None;

  return useMemo((): UnifiedAlertItem | null => {
    if (!isAwaitingAcceptance || !canOpenContentRating || !universeName) {
      return null;
    }

    return {
      id: ExperienceOverviewAlertId.ModAssistRatingsReady,
      title: translate(
        translationKey(
          'Description.ModAssistRatingsReady.BannerDescription',
          TranslationNamespace.Analytics,
        ),
        { universeName },
      ),
      severity: 'Info',
      ctaText: translate(translationKey('Action.ReviewRatings', TranslationNamespace.Analytics)),
      ctaHref: `/dashboard/creations/experiences/${universeId}/content-rating`,
      dismissible: false,
    };
  }, [canOpenContentRating, isAwaitingAcceptance, translate, universeId, universeName]);
};

export default useGetModAssistRatingsReadyAlertItem;
