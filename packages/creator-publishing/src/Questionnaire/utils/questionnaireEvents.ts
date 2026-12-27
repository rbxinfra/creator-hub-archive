import { uuidService } from '@rbx/core';
import type { UnifiedLogger } from '@rbx/unified-logger';

export const QUESTIONNAIRE_STARTED_EVENT = 'QuestionnaireStarted';
export const QUESTIONNAIRE_COMPLETED_EVENT = 'QuestionnaireCompleted';
export const SECTION_VIEWED_EVENT = 'SectionViewed';
export const QUESTION_VIEWED_EVENT = 'QuestionViewed';
export const MOD_ASSIST_CHOICE_CLICKED_EVENT = 'ModAssistChoiceClicked';
export const MOD_ASSIST_REVIEW_SHOWN_EVENT = 'ModAssistReviewShown';
export const QUESTIONNAIRE_STEP_SUBMITTED_EVENT = 'QuestionnaireStepSubmitted';
export const QUESTIONNAIRE_STEP_VIEWED_EVENT = 'QuestionnaireStepViewed';
export const QUESTIONNAIRE_GUIDANCE_TOGGLED_EVENT = 'QuestionnaireGuidanceToggled';

export type QuestionnaireStepSubmitResult = 'succeeded' | 'validation_failed' | 'error';

const ATTEMPT_STORAGE_KEY_PREFIX = 'creator-hub:questionnaire-attempt';
const DIRECT_ENTRY_POINT = 'direct';
const UNKNOWN_ENTRY_POINT = 'unknown';
const WEB_PLATFORM = 'web';

export type QuestionnaireTelemetryLogger = Pick<UnifiedLogger, 'logImpressionEvent'>;

export interface QuestionnaireEventContext {
  attemptId: string;
  entryPoint: string;
  locale: string | null;
  questionnaireId: string;
  universeId: number;
  /** Host-supplied parameters added to every event; they cannot replace the shared ones. */
  parameters?: Readonly<Record<string, string>>;
}

/** Stable reasons a step shows a failure. */
export type QuestionnaireStepFailureReason =
  | 'questionnaireLoad'
  | 'answersLoad'
  | 'genreLoad'
  | 'previewLoad'
  | 'publish'
  | 'publishStatus'
  | 'hostSubmit'
  | 'autosave'
  | 'autosaveOffline'
  | 'proposalLoad'
  | 'proposalPreviewLoad'
  | 'proposalAccept'
  | 'proposalAcceptStatus'
  | 'proposalEdit'
  | 'proposalReset';

export interface QuestionnaireStepFailure {
  reason: QuestionnaireStepFailureReason;
  /** `true` when the creator retries the failure, `false` when it shows. */
  isRetry: boolean;
  /** The failed request's HTTP status, when there was one. */
  httpStatus?: number;
}

export interface QuestionnaireStepView {
  /** A stable step name, e.g. `appType` or `preview`. */
  stepName: string;
  /** Zero-based position in the step list. */
  stepIndex: number;
  stepCount: number;
  /** Set when the step shows a failure or the creator retries one, rather than its content. */
  failure?: QuestionnaireStepFailure;
}

export interface QuestionnaireGuidanceToggle {
  /** The step the panel was toggled on, e.g. `contentQuestions`. */
  stepName: string;
  isOpen: boolean;
  trigger: 'button' | 'violation' | 'details';
}

export interface QuestionnaireViewTiming {
  clientTimestamp: string;
  durationMs: number;
}

// `start_questionnaire` is named for the button the U18 creator sees (`Action.StartQuestionnaire`).
export type ModAssistChoice = 'accept' | 'edit' | 'start_questionnaire';

/**
 * Context for the mod-assist outcome events. Unlike `QuestionnaireEventContext`, `attemptId` is
 * optional: Accept never creates an attempt, none exists yet when the review is shown, and a
 * failed edit-seed save means none exists at all — those events build parameters without
 * `attempt_id` instead of going through `getCommonParameters`. When the attempt does begin (the
 * U18 start click; the Edit choice once its seed save succeeds), the ID is minted via
 * `getOrCreateQuestionnaireAttemptId` and carried here; the container's pending ref hands the
 * same ID to `startAttempt`, which skips its own mint — the pass-down, not a storage read-back,
 * is what correlates the two events.
 */
export interface ModAssistEventContext {
  /**
   * Present only on `ModAssistChoiceClicked` for `edit` (seed save succeeded) and
   * `start_questionnaire`; its presence means the attempt began with this ID.
   */
  attemptId?: string;
  entryPoint: string;
  isOverEighteen: boolean;
  locale: string | null;
  questionnaireId: string;
  universeId: number;
}

const getAttemptStorageKey = (universeId: number, questionnaireId: string): string =>
  `${ATTEMPT_STORAGE_KEY_PREFIX}:${universeId}:${questionnaireId}`;

const getAttemptActiveMsStorageKey = (universeId: number, questionnaireId: string): string =>
  `${getAttemptStorageKey(universeId, questionnaireId)}:active-ms`;

const getAttemptActiveSinceStorageKey = (universeId: number, questionnaireId: string): string =>
  `${getAttemptStorageKey(universeId, questionnaireId)}:active-since`;

const readPositiveNumber = (storageKey: string): number => {
  const value = Number(window.localStorage.getItem(storageKey));
  return Number.isFinite(value) && value > 0 ? value : 0;
};

export const startQuestionnaireAttemptTiming = (
  universeId: number,
  questionnaireId: string,
): void => {
  try {
    const activeSinceKey = getAttemptActiveSinceStorageKey(universeId, questionnaireId);
    if (readPositiveNumber(activeSinceKey) > 0) {
      return;
    }
    window.localStorage.setItem(activeSinceKey, String(Date.now()));
  } catch {
    // Without storage the attempt reports no duration rather than failing the flow.
  }
};

export const pauseQuestionnaireAttemptTiming = (
  universeId: number,
  questionnaireId: string,
): void => {
  try {
    const activeSinceKey = getAttemptActiveSinceStorageKey(universeId, questionnaireId);
    const activeSince = readPositiveNumber(activeSinceKey);
    if (activeSince === 0) {
      return;
    }
    const activeMsKey = getAttemptActiveMsStorageKey(universeId, questionnaireId);
    const banked = readPositiveNumber(activeMsKey) + Math.max(Date.now() - activeSince, 0);
    window.localStorage.setItem(activeMsKey, String(banked));
    window.localStorage.removeItem(activeSinceKey);
  } catch {
    // Without storage the attempt reports no duration rather than failing the flow.
  }
};

const getAttemptDurationMs = (universeId: number, questionnaireId: string): number | null => {
  try {
    const activeMsKey = getAttemptActiveMsStorageKey(universeId, questionnaireId);
    const activeSinceKey = getAttemptActiveSinceStorageKey(universeId, questionnaireId);
    if (
      window.localStorage.getItem(activeMsKey) === null &&
      window.localStorage.getItem(activeSinceKey) === null
    ) {
      return null;
    }
    const activeSince = readPositiveNumber(activeSinceKey);
    const openSegmentMs = activeSince === 0 ? 0 : Math.max(Date.now() - activeSince, 0);
    return readPositiveNumber(activeMsKey) + openSegmentMs;
  } catch {
    return null;
  }
};

const getCommonParameters = (
  context: QuestionnaireEventContext,
  clientTimestamp: string,
): Record<string, string> => ({
  ...context.parameters,
  attempt_id: context.attemptId,
  entry_point: context.entryPoint,
  event_timestamp: clientTimestamp,
  locale: context.locale ?? UNKNOWN_ENTRY_POINT,
  platform: WEB_PLATFORM,
  questionnaire_id: context.questionnaireId,
  // The API exposes an immutable questionnaire ID but no separate version field.
  questionnaire_version: context.questionnaireId,
  universe_id: String(context.universeId),
});

export const logQuestionnaireStarted = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
): void => {
  logger.logImpressionEvent({
    eventName: QUESTIONNAIRE_STARTED_EVENT,
    parameters: getCommonParameters(context, new Date().toISOString()),
  });
};

export const logQuestionnaireCompleted = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
): void => {
  const attemptDurationMs = getAttemptDurationMs(context.universeId, context.questionnaireId);
  logger.logImpressionEvent({
    eventName: QUESTIONNAIRE_COMPLETED_EVENT,
    parameters: {
      ...getCommonParameters(context, new Date().toISOString()),
      ...(attemptDurationMs === null ? {} : { attempt_duration_ms: String(attemptDurationMs) }),
    },
  });
};

export const logQuestionnaireSectionViewed = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
  sectionId: string,
  timing: QuestionnaireViewTiming,
): void => {
  logger.logImpressionEvent({
    eventName: SECTION_VIEWED_EVENT,
    parameters: {
      ...getCommonParameters(context, timing.clientTimestamp),
      duration_ms: String(Math.max(Math.round(timing.durationMs), 0)),
      section_id: sectionId,
    },
  });
};

export const logQuestionnaireQuestionViewed = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
  questionId: string,
  timing: QuestionnaireViewTiming,
): void => {
  logger.logImpressionEvent({
    eventName: QUESTION_VIEWED_EVENT,
    parameters: {
      ...getCommonParameters(context, timing.clientTimestamp),
      duration_ms: String(Math.max(Math.round(timing.durationMs), 0)),
      question_id: questionId,
    },
  });
};

// Mirrors `getCommonParameters` (see `ModAssistEventContext` for why `attempt_id` is conditional
// here); keeps column parity with the attempt-grained events, including
// `questionnaire_version` = `questionnaire_id`.
const getModAssistParameters = (
  context: ModAssistEventContext,
  clientTimestamp: string,
): Record<string, string> => ({
  ...(context.attemptId ? { attempt_id: context.attemptId } : {}),
  entry_point: context.entryPoint,
  event_timestamp: clientTimestamp,
  is_over_eighteen: String(context.isOverEighteen),
  locale: context.locale ?? UNKNOWN_ENTRY_POINT,
  platform: WEB_PLATFORM,
  questionnaire_id: context.questionnaireId,
  // The API exposes an immutable questionnaire ID but no separate version field.
  questionnaire_version: context.questionnaireId,
  universe_id: String(context.universeId),
});

export const logModAssistChoiceClicked = (
  logger: QuestionnaireTelemetryLogger,
  context: ModAssistEventContext,
  choice: ModAssistChoice,
): void => {
  logger.logImpressionEvent({
    eventName: MOD_ASSIST_CHOICE_CLICKED_EVENT,
    parameters: {
      ...getModAssistParameters(context, new Date().toISOString()),
      choice,
    },
  });
};

export const logQuestionnaireStepSubmitted = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
  result: QuestionnaireStepSubmitResult,
): void => {
  logger.logImpressionEvent({
    eventName: QUESTIONNAIRE_STEP_SUBMITTED_EVENT,
    parameters: {
      ...getCommonParameters(context, new Date().toISOString()),
      result,
    },
  });
};

export const logQuestionnaireStepViewed = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
  step: QuestionnaireStepView,
): void => {
  logger.logImpressionEvent({
    eventName: QUESTIONNAIRE_STEP_VIEWED_EVENT,
    parameters: {
      ...getCommonParameters(context, new Date().toISOString()),
      step_name: step.stepName,
      step_index: String(step.stepIndex),
      step_count: String(step.stepCount),
      ...(step.failure && {
        failure_reason: step.failure.reason,
        is_retry: String(step.failure.isRetry),
        ...(step.failure.httpStatus !== undefined && {
          http_status: String(step.failure.httpStatus),
        }),
      }),
    },
  });
};

export const logModAssistReviewShown = (
  logger: QuestionnaireTelemetryLogger,
  context: ModAssistEventContext,
): void => {
  logger.logImpressionEvent({
    eventName: MOD_ASSIST_REVIEW_SHOWN_EVENT,
    parameters: getModAssistParameters(context, new Date().toISOString()),
  });
};

export const logQuestionnaireGuidanceToggled = (
  logger: QuestionnaireTelemetryLogger,
  context: QuestionnaireEventContext,
  toggle: QuestionnaireGuidanceToggle,
): void => {
  logger.logImpressionEvent({
    eventName: QUESTIONNAIRE_GUIDANCE_TOGGLED_EVENT,
    parameters: {
      ...getCommonParameters(context, new Date().toISOString()),
      step_name: toggle.stepName,
      is_open: String(toggle.isOpen),
      trigger: toggle.trigger,
    },
  });
};

export const getOrCreateQuestionnaireAttemptId = (
  universeId: number,
  questionnaireId: string,
): string => {
  const storageKey = getAttemptStorageKey(universeId, questionnaireId);

  try {
    const storedAttemptId = window.localStorage.getItem(storageKey);
    if (storedAttemptId) {
      return storedAttemptId;
    }
  } catch {
    // Storage can be unavailable in private browsing or restricted browser contexts.
  }

  const attemptId = uuidService.generateRandomUuid();
  try {
    window.localStorage.setItem(storageKey, attemptId);
  } catch {
    // The in-memory ID still correlates events for the current page lifetime.
  }
  return attemptId;
};

export const clearQuestionnaireAttemptId = (universeId: number, questionnaireId: string): void => {
  try {
    window.localStorage.removeItem(getAttemptStorageKey(universeId, questionnaireId));
    window.localStorage.removeItem(getAttemptActiveMsStorageKey(universeId, questionnaireId));
    window.localStorage.removeItem(getAttemptActiveSinceStorageKey(universeId, questionnaireId));
  } catch {
    // There is nothing else to clear when storage is unavailable.
  }
};

export const getQuestionnaireEntryPoint = (
  explicitEntryPoint?: string,
  referrer = typeof document === 'undefined' ? '' : document.referrer,
): string => {
  if (explicitEntryPoint) {
    return explicitEntryPoint;
  }
  if (!referrer) {
    return DIRECT_ENTRY_POINT;
  }

  try {
    const referrerUrl = new URL(referrer);
    if (typeof window !== 'undefined' && referrerUrl.origin === window.location.origin) {
      return referrerUrl.pathname;
    }
    return referrerUrl.hostname || UNKNOWN_ENTRY_POINT;
  } catch {
    return UNKNOWN_ENTRY_POINT;
  }
};
