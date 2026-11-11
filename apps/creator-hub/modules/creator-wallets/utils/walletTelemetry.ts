import { ThemeOption, type ThemeMode } from '@rbx/settings';
import type { UnifiedLogger } from '@rbx/unified-logger';
import type { LandingAction } from './onboardingLanding';
import { OnboardingStepOrder, type OnboardingStep } from './onboardingSteps';

export const WALLET_TELEMETRY_TAG = 'roblox-wallet';

const WALLET_LANDING_VIEWED_EVENT = 'roblox_wallet_landing_viewed';
const WALLET_NAV_CLICK_EVENT = 'roblox_wallet_nav_click';
const WALLET_ONBOARDING_STARTED_EVENT = 'roblox_wallet_onboarding_started';
const WALLET_ONBOARDING_STEP_VIEWED_EVENT = 'roblox_wallet_onboarding_step_viewed';
const WALLET_ONBOARDING_STEP_DURATION_EVENT = 'roblox_wallet_onboarding_step_duration';
const WALLET_ONBOARDING_COMPLETED_EVENT = 'roblox_wallet_onboarding_completed';
const WALLET_ONBOARDING_DURATION_EVENT = 'roblox_wallet_onboarding_duration';
const WALLET_ONBOARDING_OUTCOME_VIEWED_EVENT = 'roblox_wallet_onboarding_outcome_viewed';
const WALLET_ERROR_EVENT = 'roblox_wallet_error';

export type WalletTelemetryLogger = Pick<
  UnifiedLogger,
  'logClickEvent' | 'logImpressionEvent' | 'logErrorEvent'
>;

export type WalletDeviceClass = 'mobile' | 'tablet' | 'desktop';
export type WalletThemeOption =
  | 'dark'
  | 'light'
  | 'studio_dark'
  | 'studio_light'
  | 'sync_www'
  | 'sync_device'
  | 'unknown';

export type WalletTelemetryContext = {
  deviceClass: WalletDeviceClass;
  themeMode: ThemeMode;
  themeOption: WalletThemeOption;
  isStudioWebview: boolean;
};

export type WalletEligibility = 'eligible' | 'ineligible' | 'unknown';
export type WalletNavEntryPoint = 'finance_rail' | 'overview_get_started' | 'overview_learn_more';
export type WalletOnboardingStartReason = 'new' | 'resume';
export type WalletStepDirection = 'initial' | 'next' | 'previous' | 'redirect';
export type WalletOnboardingSegmentOutcome = 'completed' | 'exited' | 'blocked';
export type WalletErrorStage = 'onboarding_state_load' | 'kyc_initialize';

export type WalletUtmParameters = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;
const MAX_UTM_LENGTH = 100;
const TABLET_MIN_WIDTH = 600;
const DESKTOP_MIN_WIDTH = 1024;

const THEME_OPTION_MAP: Record<ThemeOption, WalletThemeOption> = {
  [ThemeOption.Dark]: 'dark',
  [ThemeOption.Light]: 'light',
  [ThemeOption.StudioDark]: 'studio_dark',
  [ThemeOption.StudioLight]: 'studio_light',
  [ThemeOption.SyncWWW]: 'sync_www',
  [ThemeOption.SyncDevice]: 'sync_device',
};

export const getWalletDeviceClass = (viewportWidth: number): WalletDeviceClass => {
  if (viewportWidth >= DESKTOP_MIN_WIDTH) {
    return 'desktop';
  }
  return viewportWidth >= TABLET_MIN_WIDTH ? 'tablet' : 'mobile';
};

export const mapThemeOptionToTelemetry = (
  themeOption: ThemeOption | undefined,
): WalletThemeOption => (themeOption && THEME_OPTION_MAP[themeOption]) ?? 'unknown';

export const getWalletUtmParameters = (search: string): WalletUtmParameters => {
  const query = new URLSearchParams(search);
  const parameters: WalletUtmParameters = {};
  UTM_KEYS.forEach((key) => {
    const value = query.get(key)?.trim().slice(0, MAX_UTM_LENGTH);
    if (value) {
      parameters[key] = value;
    }
  });
  return parameters;
};

export const getWalletEligibility = (
  eligibility: { eligible?: unknown; ineligible?: unknown } | undefined,
): WalletEligibility => {
  if (eligibility?.eligible !== undefined) {
    return 'eligible';
  }
  return eligibility?.ineligible !== undefined ? 'ineligible' : 'unknown';
};

export const getWalletStepIndex = (step: OnboardingStep): number =>
  OnboardingStepOrder.indexOf(step) + 1;

const toContextParameters = (context: WalletTelemetryContext): Record<string, string> => ({
  device_class: context.deviceClass,
  theme_mode: context.themeMode,
  theme_option: context.themeOption,
  is_studio_webview: String(context.isStudioWebview),
});

const toDurationMs = (durationMs: number) => String(Math.max(Math.round(durationMs), 0));

const logImpression = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  eventName: string,
  parameters: Record<string, string>,
) => {
  logger.logImpressionEvent({
    eventName,
    parameters: { ...toContextParameters(context), ...parameters },
    tags: [WALLET_TELEMETRY_TAG],
  });
};

export const logWalletLandingViewed = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  {
    landingAction,
    eligibility,
    ineligibilityReason,
    utm,
  }: {
    landingAction: LandingAction;
    eligibility: WalletEligibility;
    ineligibilityReason?: string;
    utm: WalletUtmParameters;
  },
) => {
  logImpression(logger, context, WALLET_LANDING_VIEWED_EVENT, {
    landing_action: landingAction,
    eligibility,
    ...(ineligibilityReason ? { ineligibility_reason: ineligibilityReason } : {}),
    ...utm,
  });
};

export const logWalletNavClick = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  { entryPoint, hasWalletAccount }: { entryPoint: WalletNavEntryPoint; hasWalletAccount: boolean },
) => {
  logger.logClickEvent({
    eventName: WALLET_NAV_CLICK_EVENT,
    parameters: {
      ...toContextParameters(context),
      entry_point: entryPoint,
      has_wallet_account: String(hasWalletAccount),
    },
    tags: [WALLET_TELEMETRY_TAG],
  });
};

export const logWalletOnboardingStarted = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  {
    attemptId,
    previousAttemptId,
    startReason,
  }: { attemptId: string; previousAttemptId?: string; startReason: WalletOnboardingStartReason },
) => {
  logImpression(logger, context, WALLET_ONBOARDING_STARTED_EVENT, {
    attempt_id: attemptId,
    start_reason: startReason,
    ...(previousAttemptId ? { previous_attempt_id: previousAttemptId } : {}),
  });
};

export const logWalletOnboardingStepViewed = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  {
    attemptId,
    step,
    direction,
  }: { attemptId: string; step: OnboardingStep; direction: WalletStepDirection },
) => {
  logImpression(logger, context, WALLET_ONBOARDING_STEP_VIEWED_EVENT, {
    attempt_id: attemptId,
    step,
    step_index: String(getWalletStepIndex(step)),
    direction,
  });
};

export const logWalletOnboardingStepDuration = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  { attemptId, step, activeMs }: { attemptId: string; step: OnboardingStep; activeMs: number },
) => {
  logImpression(logger, context, WALLET_ONBOARDING_STEP_DURATION_EVENT, {
    attempt_id: attemptId,
    step,
    step_index: String(getWalletStepIndex(step)),
    active_ms: toDurationMs(activeMs),
  });
};

export const logWalletOnboardingCompleted = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  { attemptId }: { attemptId: string },
) => {
  logImpression(logger, context, WALLET_ONBOARDING_COMPLETED_EVENT, { attempt_id: attemptId });
};

/** One event per page visit spent in the flow; sum by `attempt_id` for an attempt's total. */
export const logWalletOnboardingDuration = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  {
    attemptId,
    outcome,
    lastStep,
    activeMs,
    wallMs,
  }: {
    attemptId: string;
    outcome: WalletOnboardingSegmentOutcome;
    lastStep: OnboardingStep;
    activeMs: number;
    wallMs: number;
  },
) => {
  logImpression(logger, context, WALLET_ONBOARDING_DURATION_EVENT, {
    attempt_id: attemptId,
    outcome,
    last_step: lastStep,
    last_step_index: String(getWalletStepIndex(lastStep)),
    active_ms: toDurationMs(activeMs),
    wall_ms: toDurationMs(wallMs),
  });
};

export const logWalletOnboardingOutcomeViewed = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  { outcome, attemptId }: { outcome: string; attemptId?: string },
) => {
  logImpression(logger, context, WALLET_ONBOARDING_OUTCOME_VIEWED_EVENT, {
    outcome,
    ...(attemptId ? { attempt_id: attemptId } : {}),
  });
};

export const logWalletError = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  { stage, attemptId }: { stage: WalletErrorStage; attemptId?: string },
) => {
  logger.logErrorEvent({
    eventName: WALLET_ERROR_EVENT,
    parameters: {
      ...toContextParameters(context),
      stage,
      ...(attemptId ? { attempt_id: attemptId } : {}),
    },
    tags: [WALLET_TELEMETRY_TAG],
  });
};
