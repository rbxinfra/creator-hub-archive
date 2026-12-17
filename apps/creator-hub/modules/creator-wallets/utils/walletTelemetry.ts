import type { WalletAmountBucket } from '@rbx/creator-wallets/core';
import type { WalletTransferTelemetryEvent } from '@rbx/creator-wallets/transfer';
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
const WALLET_EVENT_PREFIX = 'roblox_wallet_';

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
export type WalletErrorStage =
  | 'onboarding_state_load'
  | 'kyc_initialize'
  | 'kyc_embed'
  | 'rfi_embed'
  | 'rfi_submit'
  | 'withdrawal_result_missing_id';
export type WalletTransactionsTab = 'wallet' | 'robux';
export type WalletTransactionsTabSource = 'initial' | 'tab_click' | 'deep_link';
export type WalletTransactionsAction = 'page_change' | 'filter_apply';
export type WalletSupportEntryPoint =
  | 'overview'
  | 'landing_rejected'
  | 'basic_information_sanctions_blocked'
  | 'rfi'
  | 'transfer_error';
export type WalletSupportLink = 'help_center' | 'contact_support';
export type WalletBlockerReason =
  | 'under_18'
  | 'minor_parent_setup'
  | 'group_wallet'
  | 'invalid_prerequisite'
  | 'ineligible'
  | 'birthdate_ineligible'
  | 'birthdate_missing'
  | 'email_unverified'
  | 'sanctions_screening_blocked';
export type WalletLegalLink =
  | 'terms'
  | 'privacy'
  | 'airwallex_terms'
  | 'airwallex_privacy'
  | 'airwallex_disclosure';
export type WalletContinueApplicationChoice = 'resume' | 'start_over' | 'dismiss';
export type WalletDraftBannerAction = 'continue' | 'delete' | 'confirm_delete' | 'keep_draft';
export type WalletEmailVerificationOutcome = 'verified' | 'unverified' | 'failed';
/** A Basic information requirement that the creator completes on roblox.com. */
export type WalletBasicInformationRequirement = 'birthdate' | 'email';
/** The requirements that still keep the legal name row's action disabled. */
export type WalletLegalNameRowBlocker = WalletBasicInformationRequirement | 'birthdate_and_email';
/** Whether the creator left and came back to the tab between seeing a requirement incomplete and completing it. */
export type WalletRequirementCompletedAction = 'after_refocus' | 'without_refocus';
export type WalletKycEmbedMode = 'kyc' | 'rfi';
export type WalletRfiType =
  | 'airwallex'
  | 'persona'
  | 'rfi_center_onboarding'
  | 'rfi_center_transaction';
export type WalletBuyRobuxOutcome = 'success';
export type WalletWithdrawalProviderOutcome = 'accepted' | 'failed' | 'timed_out';
export type WalletPersonaEntryPoint = 'basic_information' | 'identity_rfi';
export type WalletPersonaTryAction = 'first_try' | 'retry';
export type WalletPersonaOpenFailureStage =
  | 'screening_load'
  | 'start_screening'
  | 'initialize_embedding'
  | 'persona_load'
  | 'persona_error';
export type WalletPersonaFailureReason =
  | 'network'
  | 'timeout'
  | 'http_4xx'
  | 'http_5xx'
  | 'persona_error'
  | 'unknown';
export type WalletPersonaScreeningOutcome =
  | 'clear'
  | 'in_review'
  | 'needs_input'
  | 'failed'
  | 'blocked'
  | 'expired'
  | 'not_started';
/** Whether a screening status is the first one read in the visit or a later change. */
export type WalletPersonaScreeningStatusAction = 'initial' | 'changed';

export type AttemptParameters = { attemptId?: string };
type NoParameters = Record<string, never>;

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

const logClick = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  eventName: string,
  parameters: Record<string, string>,
) => {
  logger.logClickEvent({
    eventName,
    parameters: { ...toContextParameters(context), ...parameters },
    tags: [WALLET_TELEMETRY_TAG],
  });
};

const logError = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  eventName: string,
  parameters: Record<string, string>,
) => {
  logger.logErrorEvent({
    eventName,
    parameters: { ...toContextParameters(context), ...parameters },
    tags: [WALLET_TELEMETRY_TAG],
  });
};

const LOGGERS_BY_KIND = { click: logClick, impression: logImpression, error: logError };

const toAttemptParameters = ({ attemptId }: AttemptParameters): Record<string, string> =>
  attemptId ? { attempt_id: attemptId } : {};

/** Defines a log function whose event carries only the given parameter mapping. */
const defineWalletEvent =
  <P>(
    kind: keyof typeof LOGGERS_BY_KIND,
    name: string,
    toParameters: (parameters: P) => Record<string, string>,
  ) =>
  (logger: WalletTelemetryLogger, context: WalletTelemetryContext, parameters: P) =>
    LOGGERS_BY_KIND[kind](
      logger,
      context,
      `${WALLET_EVENT_PREFIX}${name}`,
      toParameters(parameters),
    );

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

// Usage

export const logWalletOverviewViewed = defineWalletEvent<NoParameters>(
  'impression',
  'overview_viewed',
  () => ({
    has_wallet_account: 'true',
  }),
);

export const logWalletTransactionsTabViewed = defineWalletEvent(
  'impression',
  'transactions_tab_viewed',
  ({ tab, source }: { tab: WalletTransactionsTab; source: WalletTransactionsTabSource }) => ({
    tab,
    action: source,
  }),
);

export const logWalletTransactionsInteraction = defineWalletEvent(
  'click',
  'transactions_interaction',
  ({ tab, action }: { tab: WalletTransactionsTab; action: WalletTransactionsAction }) => ({
    tab,
    action,
  }),
);

export const logWalletRecentTransactionsViewAllClick = defineWalletEvent<NoParameters>(
  'click',
  'recent_transactions_view_all_click',
  () => ({ entry_point: 'overview' }),
);

export const logWalletSupportLinkClick = defineWalletEvent(
  'click',
  'support_link_click',
  ({
    entryPoint,
    link,
    attemptId,
  }: { entryPoint: WalletSupportEntryPoint; link: WalletSupportLink } & AttemptParameters) => ({
    entry_point: entryPoint,
    tab: link,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletStatusAnnouncementViewed = defineWalletEvent(
  'impression',
  'status_announcement_viewed',
  ({ outcome }: { outcome: string }) => ({ outcome }),
);

export const logWalletStatusAnnouncementDismissed = defineWalletEvent(
  'click',
  'status_announcement_dismissed',
  ({ outcome }: { outcome: string }) => ({ outcome }),
);

// Money movement

export const logWalletWithdrawClick = defineWalletEvent<NoParameters>(
  'click',
  'withdraw_click',
  () => ({
    entry_point: 'overview',
  }),
);

/** Logs an event emitted by the transfer dialog in `@rbx/creator-wallets`, keeping its name. */
export const logWalletTransferEvent = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  { name, params }: WalletTransferTelemetryEvent,
) =>
  (name.endsWith('_attempted') ? logClick : logImpression)(
    logger,
    context,
    `${WALLET_EVENT_PREFIX}${name}`,
    params,
  );

/**
 * Logs the payout provider's answer to a withdrawal the transfer dialog reported as `success`.
 * `transferId` and `amountBucket` come from that dialog event so the two can be joined.
 */
export const logWalletWithdrawalProviderResult = defineWalletEvent(
  'impression',
  'withdrawal_provider_result',
  ({
    outcome,
    transferId,
    amountBucket,
  }: {
    outcome: WalletWithdrawalProviderOutcome;
    transferId?: string;
    amountBucket?: string;
  }): Record<string, string> => ({
    outcome,
    ...(transferId ? { transfer_id: transferId } : {}),
    ...(amountBucket ? { amount_bucket: amountBucket } : {}),
  }),
);

export const logWalletBuyRobuxClick = defineWalletEvent<NoParameters>(
  'click',
  'buy_robux_click',
  () => ({}),
);

export const logWalletBuyRobuxDialogViewed = defineWalletEvent<NoParameters>(
  'impression',
  'buy_robux_dialog_viewed',
  () => ({}),
);

export const logWalletBuyRobuxPurchaseStarted = defineWalletEvent(
  'click',
  'buy_robux_purchase_started',
  ({ amountBucket }: { amountBucket?: WalletAmountBucket }): Record<string, string> =>
    amountBucket ? { amount_bucket: amountBucket } : {},
);

export const logWalletBuyRobuxResult = defineWalletEvent(
  'impression',
  'buy_robux_result',
  ({ outcome }: { outcome: WalletBuyRobuxOutcome }) => ({ outcome }),
);

// Onboarding extras

export const logWalletBlockerViewed = defineWalletEvent(
  'impression',
  'blocker_viewed',
  ({ reason, attemptId }: { reason: WalletBlockerReason } & AttemptParameters) => ({
    reason,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletLandingCtaClick = defineWalletEvent(
  'click',
  'landing_cta_click',
  ({ action, attemptId }: { action: LandingAction } & AttemptParameters) => ({
    action,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletFaqToggle = defineWalletEvent(
  'click',
  'faq_toggle',
  ({
    faqKey,
    isExpanded,
    attemptId,
  }: { faqKey: string; isExpanded: boolean } & AttemptParameters) => ({
    tab: faqKey,
    action: isExpanded ? 'expand' : 'collapse',
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletLegalLinkClick = defineWalletEvent(
  'click',
  'legal_link_click',
  ({ link, attemptId }: { link: WalletLegalLink } & AttemptParameters) => ({
    tab: link,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletContinueApplicationChoice = defineWalletEvent(
  'click',
  'continue_application_choice',
  ({ choice, attemptId }: { choice: WalletContinueApplicationChoice } & AttemptParameters) => ({
    action: choice,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletDraftBannerClick = defineWalletEvent(
  'click',
  'draft_banner_click',
  ({ action, attemptId }: { action: WalletDraftBannerAction } & AttemptParameters) => ({
    action,
    ...toAttemptParameters({ attemptId }),
  }),
);

/** "Add" on the verified email row. It sends nothing; it rechecks the email status. */
export const logWalletEmailAddClicked = defineWalletEvent(
  'click',
  'email_add_clicked',
  toAttemptParameters,
);

/** The email status recheck started by "Add" returns. */
export const logWalletEmailStatusChecked = defineWalletEvent(
  'impression',
  'email_status_checked',
  ({ outcome, attemptId }: { outcome: WalletEmailVerificationOutcome } & AttemptParameters) => ({
    outcome,
    ...toAttemptParameters({ attemptId }),
  }),
);

/** The legal name row shows its action disabled; `reason` names the requirements blocking it. */
export const logWalletLegalNameRowDisabled = defineWalletEvent(
  'impression',
  'legal_name_row_disabled',
  ({ reason, attemptId }: { reason: WalletLegalNameRowBlocker } & AttemptParameters) => ({
    reason,
    ...toAttemptParameters({ attemptId }),
  }),
);

/** A requirement seen incomplete earlier in the visit to Basic information is now complete. */
export const logWalletBasicInformationRequirementCompleted = defineWalletEvent(
  'impression',
  'basic_information_requirement_completed',
  ({
    stage,
    action,
    attemptId,
  }: {
    stage: WalletBasicInformationRequirement;
    action: WalletRequirementCompletedAction;
  } & AttemptParameters) => ({
    stage,
    action,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletKycEmbedLoaded = defineWalletEvent(
  'impression',
  'kyc_embed_loaded',
  ({
    mode,
    loadMs,
    attemptId,
  }: { mode: WalletKycEmbedMode; loadMs: number } & AttemptParameters) => ({
    stage: mode,
    load_ms: toDurationMs(loadMs),
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletKycEmbedCancelled = defineWalletEvent(
  'click',
  'kyc_embed_cancelled',
  ({ mode, attemptId }: { mode: WalletKycEmbedMode } & AttemptParameters) => ({
    stage: mode,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletKycEmbedNoActionRequired = defineWalletEvent(
  'impression',
  'kyc_embed_no_action_required',
  ({ mode, attemptId }: { mode: WalletKycEmbedMode } & AttemptParameters) => ({
    stage: mode,
    ...toAttemptParameters({ attemptId }),
  }),
);

export const logWalletRfiViewed = defineWalletEvent(
  'impression',
  'rfi_viewed',
  ({ rfiType }: { rfiType: WalletRfiType }) => ({ stage: rfiType }),
);

export const logWalletRfiSubmitted = defineWalletEvent(
  'impression',
  'rfi_submitted',
  ({ rfiType }: { rfiType: WalletRfiType }) => ({ stage: rfiType }),
);

// Persona sanctions screening. `step_index` carries the try number within the visit.

type PersonaParameters = { entryPoint: WalletPersonaEntryPoint } & AttemptParameters;
type PersonaTryParameters = PersonaParameters & { tryNumber: number };

const toPersonaParameters = ({ entryPoint, attemptId }: PersonaParameters) => ({
  entry_point: entryPoint,
  ...toAttemptParameters({ attemptId }),
});

const toPersonaTryParameters = ({ tryNumber, ...parameters }: PersonaTryParameters) => ({
  ...toPersonaParameters(parameters),
  step_index: String(tryNumber),
});

export const logWalletPersonaScreeningStarted = defineWalletEvent(
  'impression',
  'persona_screening_started',
  ({ action, ...parameters }: PersonaParameters & { action: WalletPersonaTryAction }) => ({
    ...toPersonaParameters(parameters),
    action,
  }),
);

export const logWalletPersonaOpenAttempted = defineWalletEvent(
  'click',
  'persona_open_attempted',
  ({ action, ...parameters }: PersonaTryParameters & { action: WalletPersonaTryAction }) => ({
    ...toPersonaTryParameters(parameters),
    action,
  }),
);

export const logWalletPersonaOpened = defineWalletEvent(
  'impression',
  'persona_opened',
  ({ loadMs, ...parameters }: PersonaTryParameters & { loadMs: number }) => ({
    ...toPersonaTryParameters(parameters),
    load_ms: toDurationMs(loadMs),
  }),
);

export const logWalletPersonaOpenFailed = defineWalletEvent(
  'error',
  'persona_open_failed',
  ({
    stage,
    reason,
    loadMs,
    ...parameters
  }: PersonaTryParameters & {
    stage: WalletPersonaOpenFailureStage;
    reason: WalletPersonaFailureReason;
    /** Omitted when the failure did not follow a try the creator started, such as the screening's first load. */
    loadMs?: number;
  }) => ({
    ...toPersonaTryParameters(parameters),
    stage,
    reason,
    ...(loadMs === undefined ? {} : { load_ms: toDurationMs(loadMs) }),
  }),
);

export const logWalletPersonaRetryClick = defineWalletEvent(
  'click',
  'persona_retry_click',
  toPersonaTryParameters,
);

export const logWalletPersonaCompleted = defineWalletEvent(
  'impression',
  'persona_completed',
  ({ activeMs, ...parameters }: PersonaTryParameters & { activeMs: number }) => ({
    ...toPersonaTryParameters(parameters),
    active_ms: toDurationMs(activeMs),
  }),
);

export const logWalletPersonaCancelled = defineWalletEvent(
  'click',
  'persona_cancelled',
  ({ activeMs, ...parameters }: PersonaTryParameters & { activeMs: number }) => ({
    ...toPersonaTryParameters(parameters),
    active_ms: toDurationMs(activeMs),
  }),
);

export const logWalletPersonaError = defineWalletEvent(
  'error',
  'persona_error',
  ({
    reason,
    activeMs,
    ...parameters
  }: PersonaTryParameters & { reason: WalletPersonaFailureReason; activeMs: number }) => ({
    ...toPersonaTryParameters(parameters),
    reason,
    active_ms: toDurationMs(activeMs),
  }),
);

export const logWalletPersonaScreeningStatus = defineWalletEvent(
  'impression',
  'persona_screening_status',
  ({
    outcome,
    action,
    ...parameters
  }: PersonaParameters & {
    outcome: WalletPersonaScreeningOutcome;
    action: WalletPersonaScreeningStatusAction;
  }) => ({
    ...toPersonaParameters(parameters),
    outcome,
    action,
  }),
);
