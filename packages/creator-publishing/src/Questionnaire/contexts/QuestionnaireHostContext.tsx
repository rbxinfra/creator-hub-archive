import type { FunctionComponent, PropsWithChildren, ReactNode } from 'react';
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

/** Result of the v1 section-stepper IXP gate (mirrors the app's `TQuestionnaireSectionStepperGate`). */
export type QuestionnaireSectionStepperGate = {
  isSectionStepperEnabled: boolean;
  isFetched: boolean;
};

/** Render-prop component that resolves the IXP section-stepper gate (enrollment or cache read). */
export type QuestionnaireSectionStepperGateComponent = FunctionComponent<{
  children: (gate: QuestionnaireSectionStepperGate) => ReactNode;
}>;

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
  /** v1-vs-v2 questionnaire selection, from the host's `@rbx/flags` gate. */
  questionnaireVersion: {
    shouldUseV2: boolean;
    isFetched: boolean;
  };
  /** v1 section-stepper experiment (host `@rbx/flags` flag + IXP enrollment/cache). */
  sectionStepper: {
    isExperimentReady: boolean;
    isExperimentEnabled: boolean;
    Enrollment: QuestionnaireSectionStepperGateComponent;
    Cache: QuestionnaireSectionStepperGateComponent;
  };
  /** Typography used for question prompts in the host's questionnaire surface. */
  questionnaireTypography: {
    questionPrompt: QuestionnaireQuestionPromptTypography;
  };
  /** Presentation size for the questionnaire's section-progress stepper. */
  questionnaireStepper: {
    size: TStepperSize;
  };
  /** Displays translated questionnaire feedback using the host application's notification UI. */
  onNotify?: QuestionnaireNotificationHandler;
}

const DISABLED_SECTION_STEPPER_GATE: QuestionnaireSectionStepperGate = {
  isSectionStepperEnabled: false,
  isFetched: true,
};

const DisabledSectionStepperGateComponent: QuestionnaireSectionStepperGateComponent = ({
  children,
}) => <>{children(DISABLED_SECTION_STEPPER_GATE)}</>;

const ignoreNotification: QuestionnaireNotificationHandler = () => undefined;

// Shared defaults preserve the legacy questionnaire presentation; hosts provide typography explicitly.
const DEFAULT_HOST_VALUE: QuestionnaireHostContextValue = {
  scrollContainerId: 'applayout-scroll-container',
  isHostReady: true,
  startOnQuestionnaire: false,
  questionnaireVersion: {
    shouldUseV2: true,
    isFetched: true,
  },
  sectionStepper: {
    isExperimentReady: true,
    isExperimentEnabled: false,
    Enrollment: DisabledSectionStepperGateComponent,
    Cache: DisabledSectionStepperGateComponent,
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
  questionnaireVersion,
  sectionStepper,
  questionnaireTypography,
  questionnaireStepper,
  onNotify = DEFAULT_HOST_VALUE.onNotify,
}) => {
  const value = useMemo<QuestionnaireHostContextValue>(
    () => ({
      scrollContainerId,
      isHostReady,
      startOnQuestionnaire,
      onNotify,
      questionnaireVersion: {
        ...DEFAULT_HOST_VALUE.questionnaireVersion,
        ...questionnaireVersion,
      },
      sectionStepper: {
        ...DEFAULT_HOST_VALUE.sectionStepper,
        ...sectionStepper,
      },
      questionnaireTypography: {
        ...DEFAULT_HOST_VALUE.questionnaireTypography,
        ...questionnaireTypography,
      },
      questionnaireStepper: {
        ...DEFAULT_HOST_VALUE.questionnaireStepper,
        ...questionnaireStepper,
      },
    }),
    [
      scrollContainerId,
      isHostReady,
      startOnQuestionnaire,
      onNotify,
      questionnaireVersion,
      sectionStepper,
      questionnaireTypography,
      questionnaireStepper,
    ],
  );

  return (
    <QuestionnaireHostContext.Provider value={value}>{children}</QuestionnaireHostContext.Provider>
  );
};

export const useQuestionnaireHost = (): QuestionnaireHostContextValue =>
  useContext(QuestionnaireHostContext);
