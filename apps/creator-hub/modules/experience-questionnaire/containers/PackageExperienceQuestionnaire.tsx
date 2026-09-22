import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import {
  QuestionnaireContainer,
  QuestionnaireContainerV2,
  QuestionnaireHostProvider,
  type QuestionnaireNotification,
  type QuestionnaireNotificationHandler,
} from '@rbx/creator-publishing/Questionnaire';
import { useFlag } from '@rbx/flags';
import { Alert, AlertTitle, useSnackbar } from '@rbx/ui';
import { questionnaireSectionStepperEnabled } from '@generated/flags/contentSuitability';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import {
  QuestionnaireSectionStepperIxpCache,
  QuestionnaireSectionStepperIxpEnrollment,
} from '../hooks/useQuestionnaireSectionStepperGate';
import useQuestionnaireV2Gate from '../hooks/useQuestionnaireV2Gate';

interface PackageExperienceQuestionnaireProps {
  universeId: number;
}

interface PackageQuestionnaireProps extends PackageExperienceQuestionnaireProps {
  onNotify: QuestionnaireNotificationHandler;
}

/**
 * V2 branch. Mounts the hooks the v2 loading gate needs — the `CreatorHubNavigationUser` IXP layer
 * and host settings — and exposes their combined readiness as `isHostReady`. Kept in this child (not
 * the parent) so enabling the package for a v1 user does not enroll them in this v2-only IXP layer.
 */
const PackageQuestionnaireV2: FunctionComponent<PackageQuestionnaireProps> = ({
  universeId,
  onNotify,
}) => {
  const { isFetched: isIXPFetched } = useIXPParameters(IXPLayers.CreatorHubNavigationUser, {
    restoreInitialValueFromCache: true,
  });
  const { isFetched: isSettingsFetched } = useSettings();

  return (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      isHostReady={isIXPFetched && isSettingsFetched}
      onNotify={onNotify}
      questionnaireStepper={{ size: 'Medium' as const }}
      questionnaireTypography={{ questionPrompt: 'BodyLarge' as const }}
      questionnaireVersion={{ shouldUseV2: true, isFetched: true }}>
      <QuestionnaireContainerV2 universeId={universeId} />
    </QuestionnaireHostProvider>
  );
};

/**
 * V1 branch. Supplies only what the v1 container needs — the section-stepper experiment (flag + IXP
 * enrollment/cache render props) and the scroll-container id. Does not touch the
 * `CreatorHubNavigationUser` layer or host settings, so v1 users keep their prior experiment
 * exposure.
 */
const PackageQuestionnaireV1: FunctionComponent<PackageQuestionnaireProps> = ({
  universeId,
  onNotify,
}) => {
  const { ready: isStepperReady, value: isStepperEnabled } = useFlag(
    questionnaireSectionStepperEnabled,
  );

  return (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      onNotify={onNotify}
      questionnaireStepper={{ size: 'Medium' as const }}
      questionnaireTypography={{ questionPrompt: 'BodyMedium' as const }}
      questionnaireVersion={{ shouldUseV2: false, isFetched: true }}
      sectionStepper={{
        isExperimentReady: isStepperReady,
        isExperimentEnabled: isStepperEnabled ?? false,
        Enrollment: QuestionnaireSectionStepperIxpEnrollment,
        Cache: QuestionnaireSectionStepperIxpCache,
      }}>
      <QuestionnaireContainer universeId={universeId} />
    </QuestionnaireHostProvider>
  );
};

/**
 * Renders the questionnaire from the shared `@rbx/creator-publishing` package. Picks v1 vs v2 from
 * the host `@rbx/flags` gate, then delegates to a version-specific child so each mounts only the
 * host hooks its container consumes (the package cannot depend on `@rbx/flags`/IXP/settings/layout,
 * so those values are injected via `QuestionnaireHostProvider`). Splitting the branches keeps the
 * v2-only `CreatorHubNavigationUser` IXP enrollment off the v1 path.
 */
const PackageExperienceQuestionnaire: FunctionComponent<PackageExperienceQuestionnaireProps> = ({
  universeId,
}) => {
  const { shouldUseV2 } = useQuestionnaireV2Gate();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const onNotify = useCallback(
    ({ severity, title, message }: QuestionnaireNotification) => {
      enqueue({
        anchorOrigin: {
          vertical: 'top',
          horizontal: 'center',
        },
        children: (
          <Alert severity={severity}>
            <AlertTitle>{title}</AlertTitle>
            {message}
          </Alert>
        ),
        autoHide: true,
        onClose: closeSnackbar,
      });
    },
    [closeSnackbar, enqueue],
  );

  return shouldUseV2 ? (
    <PackageQuestionnaireV2 universeId={universeId} onNotify={onNotify} />
  ) : (
    <PackageQuestionnaireV1 universeId={universeId} onNotify={onNotify} />
  );
};

export default PackageExperienceQuestionnaire;
