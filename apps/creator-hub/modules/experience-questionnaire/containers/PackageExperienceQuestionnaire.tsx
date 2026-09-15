import type { FunctionComponent } from 'react';
import React from 'react';
import {
  QuestionnaireContainer,
  QuestionnaireContainerV2,
  QuestionnaireHostProvider,
} from '@rbx/creator-publishing/Questionnaire';
import { useFlag } from '@rbx/flags';
import { questionnaireSectionStepperEnabled } from '@generated/flags/contentSuitability';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import {
  QuestionnaireSectionStepperIxpCache,
  QuestionnaireSectionStepperIxpEnrollment,
} from '@modules/questionnaire/hooks/useQuestionnaireSectionStepperGate';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import useQuestionnaireV2Gate from '../hooks/useQuestionnaireV2Gate';

interface PackageExperienceQuestionnaireProps {
  universeId: number;
}

/**
 * V2 branch. Mounts the hooks the v2 loading gate needs — the `CreatorHubNavigationUser` IXP layer
 * and host settings — and exposes their combined readiness as `isHostReady`. Kept in this child (not
 * the parent) so enabling the package for a v1 user does not enroll them in this v2-only IXP layer.
 */
const PackageQuestionnaireV2: FunctionComponent<PackageExperienceQuestionnaireProps> = ({
  universeId,
}) => {
  const { isFetched: isIXPFetched } = useIXPParameters(IXPLayers.CreatorHubNavigationUser, {
    restoreInitialValueFromCache: true,
  });
  const { isFetched: isSettingsFetched } = useSettings();

  return (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      isHostReady={isIXPFetched && isSettingsFetched}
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
const PackageQuestionnaireV1: FunctionComponent<PackageExperienceQuestionnaireProps> = ({
  universeId,
}) => {
  const { ready: isStepperReady, value: isStepperEnabled } = useFlag(
    questionnaireSectionStepperEnabled,
  );

  return (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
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
 * v2-only `CreatorHubNavigationUser` IXP enrollment off the v1 path. Gated behind
 * `questionnaireUsePackage` in `ExperienceQuestionnaireContainer`, which already blocks rendering
 * until this gate has fetched.
 */
const PackageExperienceQuestionnaire: FunctionComponent<PackageExperienceQuestionnaireProps> = ({
  universeId,
}) => {
  const { shouldUseV2 } = useQuestionnaireV2Gate();

  return shouldUseV2 ? (
    <PackageQuestionnaireV2 universeId={universeId} />
  ) : (
    <PackageQuestionnaireV1 universeId={universeId} />
  );
};

export default PackageExperienceQuestionnaire;
