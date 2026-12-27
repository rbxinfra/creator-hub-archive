import type { FunctionComponent } from 'react';
import React from 'react';
import {
  QuestionnaireContainer,
  QuestionnaireContainerV2,
  QuestionnaireHostProvider,
  useUniverseQuestionnaireV2Gate,
  type QuestionnaireNotificationHandler,
} from '@rbx/creator-publishing/Questionnaire';
import { useFlag } from '@rbx/flags';
import {
  buildPreFillRating as buildPreFillRatingFlag,
  enableProposedIarcQuestionnaire as enableProposedIarcQuestionnaireFlag,
} from '@generated/flags/contentSuitability';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { PageLoading } from '@modules/miscellaneous/components';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import useQuestionnaireV2Gate from '../hooks/useQuestionnaireV2Gate';
import showQuestionnaireNotification from '../utils/showQuestionnaireNotification';

interface PackageExperienceQuestionnaireProps {
  universeId: number;
}

interface PackageQuestionnaireProps extends PackageExperienceQuestionnaireProps {
  onNotify: QuestionnaireNotificationHandler;
  enableProposedIarcQuestionnaire?: boolean;
}

/**
 * V2 branch. Mounts the hooks the v2 loading gate needs — the `CreatorHubNavigationUser` IXP layer
 * and host settings — and exposes their combined readiness as `isHostReady`. Kept in this child (not
 * the parent) so enabling the package for a v1 user does not enroll them in this v2-only IXP layer.
 */
const PackageQuestionnaireV2: FunctionComponent<PackageQuestionnaireProps> = ({
  universeId,
  onNotify,
  enableProposedIarcQuestionnaire,
}) => {
  const { isFetched: isIXPFetched } = useIXPParameters(IXPLayers.CreatorHubNavigationUser, {
    restoreInitialValueFromCache: true,
  });

  return (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      isHostReady={isIXPFetched}
      onNotify={onNotify}
      questionnaireStepper={{ size: 'Medium' as const }}
      questionnaireTypography={{ questionPrompt: 'BodyLarge' as const }}
      questionnaireVersion={{ shouldUseV2: true, isFetched: true }}>
      <QuestionnaireContainerV2
        universeId={universeId}
        enableProposedIarcQuestionnaire={enableProposedIarcQuestionnaire}
      />
    </QuestionnaireHostProvider>
  );
};

/**
 * V1 branch. Supplies the scroll container, typography, version, and the Build pre-fill gate. Does
 * not touch the `CreatorHubNavigationUser` layer or host settings.
 */
const PackageQuestionnaireV1: FunctionComponent<PackageQuestionnaireProps> = ({
  universeId,
  onNotify,
}) => {
  const { ready: isBuildPreFillReady, value: isBuildPreFillOn } = useFlag(buildPreFillRatingFlag);

  return (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      isBuildPreFillEnabled={isBuildPreFillReady && isBuildPreFillOn}
      onNotify={onNotify}
      questionnaireStepper={{ size: 'Medium' as const }}
      questionnaireTypography={{ questionPrompt: 'BodyMedium' as const }}
      questionnaireVersion={{ shouldUseV2: false, isFetched: true }}>
      <QuestionnaireContainer universeId={universeId} />
    </QuestionnaireHostProvider>
  );
};

/**
 * Renders the questionnaire from the shared `@rbx/creator-publishing` package. Picks v1 vs v2 from
 * the host `@rbx/flags` gate, with v1 for legacy Build universes, and shows a loading state until
 * both are known. It then delegates to a version-specific child so each mounts only the
 * host hooks its container consumes (the package cannot depend on `@rbx/flags`/IXP/settings/layout,
 * so those values are injected via `QuestionnaireHostProvider`). Splitting the branches keeps the
 * v2-only `CreatorHubNavigationUser` IXP enrollment off the v1 path.
 */
const PackageExperienceQuestionnaire: FunctionComponent<PackageExperienceQuestionnaireProps> = ({
  universeId,
}) => {
  const { isFetched, shouldUseV2 } = useUniverseQuestionnaireV2Gate(
    universeId,
    useQuestionnaireV2Gate(),
  );
  const { value: shouldEnableProposedIarcQuestionnaire } = useFlag(
    enableProposedIarcQuestionnaireFlag,
  );

  if (!isFetched) {
    return <PageLoading />;
  }

  return shouldUseV2 ? (
    <PackageQuestionnaireV2
      universeId={universeId}
      onNotify={showQuestionnaireNotification}
      enableProposedIarcQuestionnaire={shouldEnableProposedIarcQuestionnaire ?? false}
    />
  ) : (
    <PackageQuestionnaireV1 universeId={universeId} onNotify={showQuestionnaireNotification} />
  );
};

export default PackageExperienceQuestionnaire;
