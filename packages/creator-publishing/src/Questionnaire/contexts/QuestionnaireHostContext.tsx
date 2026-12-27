import type { FunctionComponent, PropsWithChildren } from 'react';
import React, { createContext, useContext, useMemo } from 'react';
import type { TStepperSize } from '@rbx/foundation-ui';

/**
 * The single seam for everything the questionnaire needs from its host application that cannot live
 * in a shared package: feature-flag / experiment decisions (`@rbx/flags`, IXP), host environment
 * readiness, layout constants, and notification presentation. Creator-hub supplies real values
 * from its flag/IXP/settings/UI providers; Studio (no flags, no IXP) relies on the Studio-safe
 * defaults below.
 *
 * Keeping this out of the package is a hard Studio constraint — the shared module must not import
 * `@rbx/flags`, `@modules/*` IXP, or app layout internals.
 */

export type QuestionnaireNotificationSeverity = 'error' | 'success';

export interface QuestionnaireNotificationAction {
  label: string;
  href?: string;
  onAction?: VoidFunction;
}

export interface QuestionnaireNotification {
  severity: QuestionnaireNotificationSeverity;
  title: string;
  message: string;
  action?: QuestionnaireNotificationAction;
}

export type QuestionnaireNotificationHandler = (notification: QuestionnaireNotification) => void;

export type QuestionnaireQuestionPromptTypography = 'BodySmall' | 'BodyMedium' | 'BodyLarge';

export type QuestionnaireSurface = 'creatorHub' | 'studio';

export interface QuestionnaireHostContextValue {
  /** DOM id of the host scroll container, used for scroll-to-top. */
  scrollContainerId: string;
  /**
   * v2 loading gate: whether the host's environment (IXP layers + settings) has resolved. The v2
   * container blocks its first paint on this so banners do not shift after load.
   */
  isHostReady: boolean;
  /** When true, the v1 questionnaire opens directly on its form, skipping the landing sub-page. */
  startOnQuestionnaire: boolean;
  /**
   * When true, the v1 questionnaire shows the latest Build pre-fill rating on its landing sub-page
   * and pre-selects the rated descriptors' answers when the form opens.
   */
  isBuildPreFillEnabled: boolean;
  /** v1-vs-v2 questionnaire selection, from the host's `@rbx/flags` gate. */
  questionnaireVersion: {
    shouldUseV2: boolean;
    isFetched: boolean;
  };
  /** Typography used for question prompts in the host's questionnaire surface. */
  questionnaireTypography: {
    questionPrompt: QuestionnaireQuestionPromptTypography;
  };
  /** Presentation size for the questionnaire's section-progress stepper. */
  questionnaireStepper: {
    size: TStepperSize;
  };
  /** Studio's V2 layout: smaller stepper text, section titles and answer controls. */
  useStudioV2Layout?: boolean;
  /** Displays translated questionnaire feedback using the host application's notification UI. */
  onNotify?: QuestionnaireNotificationHandler;
  /** Host app reported as `surface` on publishing questionnaire telemetry; omitted when unset. */
  surface?: QuestionnaireSurface;
  /** Called when the embedded 320px guidance panel opens or closes, including on unmount. */
  onGuidancePanelOpenChange?: (isOpen: boolean) => void;
  /**
   * False where YouTube iframes can't play, e.g. Studio's WebView: the guidance panel then links
   * each YouTube video's thumbnail to youtube.com. Unset embeds them.
   */
  canEmbedYouTube?: boolean;
}

const ignoreNotification: QuestionnaireNotificationHandler = () => undefined;

// Shared defaults preserve the legacy questionnaire presentation; hosts provide typography explicitly.
const DEFAULT_HOST_VALUE: QuestionnaireHostContextValue = {
  scrollContainerId: 'applayout-scroll-container',
  isHostReady: true,
  startOnQuestionnaire: false,
  isBuildPreFillEnabled: false,
  questionnaireVersion: {
    shouldUseV2: true,
    isFetched: true,
  },
  questionnaireTypography: {
    questionPrompt: 'BodyLarge',
  },
  questionnaireStepper: {
    size: 'Medium',
  },
  onNotify: ignoreNotification,
};

const QuestionnaireHostContext = createContext<QuestionnaireHostContextValue>(DEFAULT_HOST_VALUE);

export type QuestionnaireHostProviderProps = PropsWithChildren<
  Partial<QuestionnaireHostContextValue>
>;

/**
 * Host apps wrap the questionnaire containers with this and supply the values they can compute.
 * Anything omitted falls back to the Studio-safe default.
 */
export const QuestionnaireHostProvider: FunctionComponent<QuestionnaireHostProviderProps> = ({
  children,
  scrollContainerId = DEFAULT_HOST_VALUE.scrollContainerId,
  isHostReady = DEFAULT_HOST_VALUE.isHostReady,
  startOnQuestionnaire = DEFAULT_HOST_VALUE.startOnQuestionnaire,
  isBuildPreFillEnabled = DEFAULT_HOST_VALUE.isBuildPreFillEnabled,
  questionnaireVersion,
  questionnaireTypography,
  questionnaireStepper,
  useStudioV2Layout,
  onNotify = DEFAULT_HOST_VALUE.onNotify,
  surface,
  onGuidancePanelOpenChange,
  canEmbedYouTube,
}) => {
  const value = useMemo<QuestionnaireHostContextValue>(
    () => ({
      scrollContainerId,
      isHostReady,
      startOnQuestionnaire,
      isBuildPreFillEnabled,
      onNotify,
      surface,
      onGuidancePanelOpenChange,
      questionnaireVersion: {
        ...DEFAULT_HOST_VALUE.questionnaireVersion,
        ...questionnaireVersion,
      },
      questionnaireTypography: {
        ...DEFAULT_HOST_VALUE.questionnaireTypography,
        ...questionnaireTypography,
      },
      questionnaireStepper: {
        ...DEFAULT_HOST_VALUE.questionnaireStepper,
        ...questionnaireStepper,
      },
      useStudioV2Layout,
      canEmbedYouTube,
    }),
    [
      scrollContainerId,
      isHostReady,
      startOnQuestionnaire,
      isBuildPreFillEnabled,
      onNotify,
      surface,
      onGuidancePanelOpenChange,
      questionnaireVersion,
      questionnaireTypography,
      questionnaireStepper,
      useStudioV2Layout,
      canEmbedYouTube,
    ],
  );

  return (
    <QuestionnaireHostContext.Provider value={value}>{children}</QuestionnaireHostContext.Provider>
  );
};

export const useQuestionnaireHost = (): QuestionnaireHostContextValue =>
  useContext(QuestionnaireHostContext);
