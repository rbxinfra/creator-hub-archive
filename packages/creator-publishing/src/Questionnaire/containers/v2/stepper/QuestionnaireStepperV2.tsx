import type { FunctionComponent, ReactNode } from 'react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert, Stepper } from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import type { HelpInfo } from '../../../clients/experienceQuestionnaire';
import QuestionnaireSectionSteps from '../../../components/QuestionnaireSectionSteps';
import FailureView from '../../../components/shared/FailureView';
import PageLoading from '../../../components/shared/PageLoading';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { QuestionnaireHelpInfoProvider } from '../../../contexts/QuestionnaireHelpInfoContext';
import { useQuestionnaireHost } from '../../../contexts/QuestionnaireHostContext';
import {
  QuestionnaireStepFailureProvider,
  type QuestionnaireStepFailureContextValue,
} from '../../../contexts/QuestionnaireStepFailureContext';
import useIsBelowMediumViewport from '../../../hooks/useIsBelowMediumViewport';
import useLoadFailure from '../../../hooks/useLoadFailure';
import buildSectionGuidanceMap from '../../../utils/buildSectionGuidanceMap';
import convertToRobloxLocale from '../../../utils/localizationHelper';
import {
  useAdditionalQuestionnaire,
  useLatestQuestionnaireId,
  useQuestionnaire,
} from '../../../utils/queries';
import type {
  QuestionnaireGuidanceToggle,
  QuestionnaireStepFailure,
  QuestionnaireStepView,
} from '../../../utils/questionnaireEvents';
import type { TPublishingQuestionnaireGameDetails } from '../../PublishingQuestionnaire';
import ModerationFeedbackAlert from '../ModerationFeedbackAlert';
import AdditionalQuestionnaire from './AdditionalQuestionnaire';
import EmbeddedGuidanceButton from './EmbeddedGuidanceButton';
import EmbeddedGuidancePanel from './EmbeddedGuidancePanel';
import EmbeddedQuestionnaireHeader from './EmbeddedQuestionnaireHeader';
import GameDetailsStep from './GameDetailsStep';
import GuidanceSideSheet, { GuidanceFloatingButton } from './GuidanceSideSheet';
import MainQuestionnaire from './MainQuestionnaire';
import QuestionnairePreviewV2 from './QuestionnairePreviewV2';
import {
  EMBEDDED_SCROLL_BODY_CLASS_NAME,
  type TQuestionnaireStepperLayout,
} from './questionnaireStepperLayout';
import { isQuestionnaireV2MainStep, type TQuestionnaireV2StepKey } from './questionnaireV2Steps';
import StepLoadFallback, { QuestionnaireStepsSkeleton } from './StepLoadFallback';
import useQuestionnaireV2Steps from './useQuestionnaireV2Steps';

function findScrollParent(node: HTMLElement): HTMLElement | null {
  let parent = node.parentElement;
  while (parent) {
    const { overflowY } = window.getComputedStyle(parent);
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

interface QuestionnaireStepperV2Props {
  attemptId: string;
  entryPoint: string;
  universeId: number;
  /** Called after publishing; the publish button stays loading until a returned promise settles. */
  onComplete: () => void | Promise<void>;
  onCancel: () => void;
  layout?: TQuestionnaireStepperLayout;
  /** Called by Back on the first step; defaults to `onCancel`. */
  onBackFromFirstStep?: () => void;
  /** Reports whether a step's save, submit or publish is in flight. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Extra parameters for the steps' section and question view events. */
  telemetryParameters?: Readonly<Record<string, string>>;
  /**
   * Called once per step visit, including revisits, when the step's content shows. `Embedded` also
   * calls it with `failure` each time a step shows a failure and each time the creator retries one.
   */
  onStepViewed?: (view: QuestionnaireStepView) => void;
  /** Called when the creator or a violation opens or closes the guidance panel. `Embedded` only. */
  onGuidanceToggled?: (toggle: QuestionnaireGuidanceToggle) => void;
  /** Adds a Game details step first. `Embedded` only. */
  gameDetails?: TPublishingQuestionnaireGameDetails;
  submitAction?: 'Publish' | 'Submit';
  canSkipAgeVerification?: boolean;
  isEditingProposedQuestionnaire?: boolean;
  proposedSubmissionDate?: Date | null;
  onResetProposedQuestionnaire?: (questionnaireIds: {
    mainQuestionnaireId: string;
    additionalQuestionnaireId?: string;
  }) => void | Promise<boolean | void>;
  /**
   * Set while the host hides the steps: the guidance panel reports closed, and a step that completes
   * doesn't advance, so the host can show it again. `Embedded` only.
   */
  isHidden?: boolean;
  /**
   * Shows above the title on every step but Preview, and hides the header description, while the
   * creator edits a moderator's proposed answers. `Embedded` only.
   */
  proposalNotice?: ReactNode;
}

const hasGameDetailsStep = ({
  layout,
  gameDetails,
}: Pick<QuestionnaireStepperV2Props, 'layout' | 'gameDetails'>): boolean =>
  layout === 'Embedded' && gameDetails !== undefined;

const QuestionnaireStepperV2: FunctionComponent<QuestionnaireStepperV2Props> = ({
  attemptId,
  entryPoint,
  universeId,
  onComplete,
  onCancel,
  layout = 'Page',
  onBackFromFirstStep,
  onBusyChange,
  telemetryParameters,
  onStepViewed,
  onGuidanceToggled,
  gameDetails,
  submitAction,
  canSkipAgeVerification,
  isEditingProposedQuestionnaire = false,
  proposedSubmissionDate,
  onResetProposedQuestionnaire,
  isHidden = false,
  proposalNotice,
}) => {
  const isEmbedded = layout === 'Embedded';
  const showsGameDetailsStep = hasGameDetailsStep({ layout, gameDetails });
  const { locale } = useLocalization();
  const { translate } = useTranslation();
  const host = useQuestionnaireHost();
  const localeCode = convertToRobloxLocale(locale);
  const formattedProposedSubmissionDate = proposedSubmissionDate
    ? proposedSubmissionDate.toLocaleDateString(locale ?? undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'UTC',
        timeZoneName: 'short',
      })
    : '';
  const {
    data: questionnaireIdData,
    isLoading: isQuestionnaireIdLoading,
    isFetching: isQuestionnaireIdFetching,
    isError: isQuestionnaireIdError,
    refetch: refetchQuestionnaireId,
  } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;
  const isOverEighteenQuestionnaire = questionnaireIdData?.isOverEighteenQuestionnaire ?? true;
  const {
    data: questionnaireData,
    isLoading: isQuestionnaireLoading,
    isFetching: isQuestionnaireFetching,
    isError: isQuestionnaireError,
    refetch: refetchQuestionnaire,
  } = useQuestionnaire(questionnaireId, localeCode);
  const [selectedStepKey, setSelectedStepKey] = useState<TQuestionnaireV2StepKey | null>(null);
  const { stepKeys, activeStepKey, activeStepIndex, steps } = useQuestionnaireV2Steps({
    isEmbedded,
    hasGameDetailsStep: showsGameDetailsStep,
    questionnaire: questionnaireData,
    isOverEighteenQuestionnaire,
    selectedStepKey,
  });
  const [mainQuestionnaireId, setMainQuestionnaireId] = useState<string | null>(null);
  const [additionalQuestionnaireId, setAdditionalQuestionnaireId] = useState<string | null>(null);
  const isMobile = useIsBelowMediumViewport();
  // Embedded: whether the creator or a violation opened guidance, kept across steps.
  const [isSideSheetOpen, setIsSideSheetOpen] = useState(!isEmbedded && !isMobile);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [actionBarContainer, setActionBarContainer] = useState<HTMLDivElement | null>(null);
  const [isViolatingGuidelines, setIsViolatingGuidelines] = useState(false);
  const [violatedSectionIds, setViolatedSectionIds] = useState<Set<string>>(new Set());
  const [warningDismissed, setWarningDismissed] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  // Steps' saves, submits and publishes in flight; they can overlap.
  const busyStepCountRef = useRef(0);
  const [isStepBusy, setIsStepBusy] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  // Changes on every step change, so each visit can tell itself apart from later ones.
  const [navigationId, setNavigationId] = useState(0);
  const navigationIdRef = useRef(0);
  // The panel's open state as last reported to the host.
  const reportedGuidanceOpenRef = useRef(false);
  // An open panel stays while a new step loads its guidance, so the host keeps its width.
  const [isGuidanceHeld, setIsGuidanceHeld] = useState(false);
  // Embedded: whether the creator, not a violation, last opened guidance.
  const hasCreatorOpenedGuidanceRef = useRef(false);
  // Embedded: a View details link's help info, shown in the panel; a new key resets its tabs.
  const [guidanceDetail, setGuidanceDetail] = useState<{ helpInfo: HelpInfo; key: number } | null>(
    null,
  );
  const guidanceDetailKeyRef = useRef(0);
  // Phone width opens the help dialog instead, so the panel drops the details.
  if (isMobile && guidanceDetail) {
    setGuidanceDetail(null);
  }

  // The embedded body scrolls itself, so it needs no minimum height from a host scroll parent.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || isEmbedded) {
      return undefined;
    }

    const scrollParent = findScrollParent(el);
    if (!scrollParent) {
      return undefined;
    }

    const update = () => {
      const scrollRect = scrollParent.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const offsetFromScrollTop = elRect.top - scrollRect.top + scrollParent.scrollTop;
      el.style.minHeight = `${scrollParent.clientHeight - offsetFromScrollTop}px`;
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(scrollParent);
    return () => observer.disconnect();
  }, [isEmbedded]);

  // Wrapper that changes the step and resets the active section in the same
  // synchronous event-handler batch.  Using a useEffect to reset would race
  // with the child QuestionnaireAccordions effect that sets the initial
  // section on mount (React runs child effects before parent effects).
  const goToStep = useCallback(
    (key: TQuestionnaireV2StepKey) => {
      navigationIdRef.current += 1;
      setNavigationId(navigationIdRef.current);
      setSelectedStepKey(key);
      setActiveSectionId(null);
      setIsViolatingGuidelines(false);
      setViolatedSectionIds(new Set());
      setWarningDismissed(false);
      setGuidanceDetail(null);
      if (isEmbedded) {
        setIsGuidanceHeld(reportedGuidanceOpenRef.current);
        if (scrollBodyRef.current) {
          scrollBodyRef.current.scrollTop = 0;
        }
      } else {
        document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
      }
    },
    [host.scrollContainerId, isEmbedded],
  );

  const isOnRobloxQuestions = activeStepKey === 'robloxQuestions';
  // Resolve this while editing proposed answers so Reset can clear Roblox answers before that
  // step is visited. Preserve the embedded guidance query's existing step-based behavior.
  const {
    data: additionalQuestionnaireData,
    isLoading: isAdditionalQuestionnaireLoading,
    isFetching: isAdditionalQuestionnaireFetching,
    isError: isAdditionalQuestionnaireError,
  } = useAdditionalQuestionnaire(
    isEditingProposedQuestionnaire || (isEmbedded && isOnRobloxQuestions)
      ? questionnaireId
      : undefined,
    universeId,
    localeCode,
  );
  const sectionGuidanceMap = buildSectionGuidanceMap(
    (isOnRobloxQuestions ? additionalQuestionnaireData : questionnaireData)?.sections,
  );

  // On step 0 (App Type), activeSectionId is null because MainQuestionnaire
  // only triggers onActiveSectionChange from the accordion in step 1.
  // Fall back to the first section's ID so guidance still appears.
  const appTypeSectionId = questionnaireData?.sections?.[0]?.id ?? null;
  const effectiveSectionId =
    activeSectionId ?? (activeStepKey === 'appType' ? appTypeSectionId : null);
  const robloxGuidance = effectiveSectionId ? (sectionGuidanceMap[effectiveSectionId] ?? '') : '';

  const handleActiveSectionChange = useCallback(
    (sectionId: string | null) => {
      // Embedded keeps the last section's guidance while every section is collapsed.
      if (isEmbedded && sectionId === null) {
        return;
      }
      // The panel follows a newly expanded section, as its guidance does.
      if (sectionId !== activeSectionId) {
        setGuidanceDetail(null);
      }
      setActiveSectionId(sectionId);
      setWarningDismissed(false);
    },
    [activeSectionId, isEmbedded],
  );

  const handleViolation = useCallback(
    (isViolating: boolean, violatedIds?: Set<string>) => {
      setIsViolatingGuidelines(isViolating);
      setViolatedSectionIds(violatedIds ?? new Set());
      setWarningDismissed(false);
      if (!isViolating) {
        // An allowed App type clears a violation's lone warning, closing it as Ok does.
        if (isEmbedded && !robloxGuidance && !hasCreatorOpenedGuidanceRef.current) {
          setIsSideSheetOpen(false);
        }
        return;
      }
      if (!isEmbedded) {
        setIsSideSheetOpen(true);
        return;
      }
      // Embedded opens only on a violated section's warning or the current section's guidance.
      if (!violatedIds?.size && !robloxGuidance) {
        return;
      }
      setGuidanceDetail(null);
      setIsSideSheetOpen(true);
      if (!reportedGuidanceOpenRef.current) {
        onGuidanceToggled?.({ stepName: activeStepKey, isOpen: true, trigger: 'violation' });
      }
    },
    [activeStepKey, isEmbedded, onGuidanceToggled, robloxGuidance],
  );

  const isActiveSectionViolated =
    isViolatingGuidelines && !!effectiveSectionId && violatedSectionIds.has(effectiveSectionId);
  const showViolationWarning = isActiveSectionViolated && !warningDismissed;

  const handleDismissWarning = useCallback(() => {
    setWarningDismissed(true);
    // A violation's lone warning closes with it, unless the creator opened guidance.
    if (isEmbedded && !robloxGuidance && !hasCreatorOpenedGuidanceRef.current) {
      setIsSideSheetOpen(false);
    }
  }, [isEmbedded, robloxGuidance]);

  const isOnMainQuestionnaire = isQuestionnaireV2MainStep(activeStepKey);
  const isOnGuidanceStep = isOnMainQuestionnaire || (isEmbedded && isOnRobloxQuestions);
  // Embedded also shows a warning for a section without guidance, a held panel and help info.
  const hasGuidance =
    isOnGuidanceStep &&
    (!!robloxGuidance ||
      (isEmbedded && (showViolationWarning || isGuidanceHeld || guidanceDetail !== null)));

  // Embedded keeps the creator's choice; the panel shows wherever there is guidance.
  useEffect(() => {
    if (!isEmbedded) {
      // oxlint-disable-next-line react/set-state-in-effect -- syncing side sheet visibility to guidance/mobile state
      setIsSideSheetOpen(hasGuidance && !isMobile);
    }
  }, [effectiveSectionId, isEmbedded, isMobile, hasGuidance]);

  // A failed background refetch keeps the loaded data, so only missing data blocks the flow. The
  // failure stays up while a retry of the id fetches the questionnaire it needs.
  const hasEmbeddedLoadFailure = useLoadFailure(
    isQuestionnaireIdError || isQuestionnaireError,
    !!questionnaireData,
  );
  const areEmbeddedStepsShown = !hasEmbeddedLoadFailure && !!questionnaireData;
  // Figma hides guidance while a failure replaces the step.
  const [isStepFailureShown, setIsStepFailureShown] = useState(false);

  const guidancePanelId = useId();
  const isEmbeddedGuidanceAvailable =
    isEmbedded && areEmbeddedStepsShown && hasGuidance && !isStepFailureShown;
  const isGuidancePanelShown = isEmbeddedGuidanceAvailable && isSideSheetOpen && !isHidden;
  const { onGuidancePanelOpenChange } = host;
  // The cleanup also narrows the host on unmount.
  useEffect(() => {
    if (!isGuidancePanelShown) {
      return undefined;
    }
    reportedGuidanceOpenRef.current = true;
    onGuidancePanelOpenChange?.(true);
    return () => {
      reportedGuidanceOpenRef.current = false;
      onGuidancePanelOpenChange?.(false);
    };
  }, [isGuidancePanelShown, onGuidancePanelOpenChange]);

  const handleGuidanceToggle = useCallback(() => {
    const isOpen = !isGuidancePanelShown;
    hasCreatorOpenedGuidanceRef.current = isOpen;
    // The book always opens on the section's guidance.
    setGuidanceDetail(null);
    setIsSideSheetOpen(isOpen);
    onGuidanceToggled?.({ stepName: activeStepKey, isOpen, trigger: 'button' });
  }, [activeStepKey, isGuidancePanelShown, onGuidanceToggled]);

  const openGuidanceDetail = useCallback(
    (helpInfo: HelpInfo) => {
      guidanceDetailKeyRef.current += 1;
      setGuidanceDetail({ helpInfo, key: guidanceDetailKeyRef.current });
      hasCreatorOpenedGuidanceRef.current = true;
      if (!isGuidancePanelShown) {
        setIsSideSheetOpen(true);
        onGuidanceToggled?.({ stepName: activeStepKey, isOpen: true, trigger: 'details' });
      }
    },
    [activeStepKey, isGuidancePanelShown, onGuidanceToggled],
  );

  const handleGuidanceDetailBack = useCallback(() => setGuidanceDetail(null), []);

  // Steps call this once their content, not a loading or failure view, shows; one view per visit.
  const lastViewedNavigationIdRef = useRef<number | null>(null);
  const handleStepContentShown = useCallback(() => {
    setIsGuidanceHeld(false);
    if (!onStepViewed || lastViewedNavigationIdRef.current === navigationId) {
      return;
    }
    lastViewedNavigationIdRef.current = navigationId;
    onStepViewed({
      stepName: activeStepKey,
      stepIndex: activeStepIndex,
      stepCount: stepKeys.length,
    });
  }, [activeStepIndex, activeStepKey, navigationId, onStepViewed, stepKeys.length]);

  const stepFailureContext = useMemo<QuestionnaireStepFailureContextValue>(
    () => ({
      onFailure: (failure: QuestionnaireStepFailure) =>
        onStepViewed?.({
          stepName: activeStepKey,
          stepIndex: activeStepIndex,
          stepCount: stepKeys.length,
          failure,
        }),
      onFailureShownChange: setIsStepFailureShown,
    }),
    [activeStepIndex, activeStepKey, onStepViewed, stepKeys.length],
  );

  // Embedded steps ignore a submit that settles after the creator left the visit it started on.
  const isVisitCurrent = useCallback(
    () => !isEmbedded || navigationIdRef.current === navigationId,
    [isEmbedded, navigationId],
  );
  const isHiddenRef = useRef(isHidden);
  useEffect(() => {
    isHiddenRef.current = isHidden;
  }, [isHidden]);
  const canAdvance = useCallback(() => isVisitCurrent() && !isHiddenRef.current, [isVisitCurrent]);

  const handleMainQuestionnaireComplete = useCallback(
    (id: string) => {
      if (!canAdvance()) {
        return;
      }
      setMainQuestionnaireId(id);
      goToStep('robloxQuestions');
    },
    [canAdvance, goToStep],
  );

  const handleGameDetailsComplete = useCallback(() => {
    if (!canAdvance()) {
      return;
    }
    goToStep(stepKeys[activeStepIndex + 1]);
  }, [activeStepIndex, canAdvance, goToStep, stepKeys]);

  const handleAdditionalQuestionnaireComplete = useCallback(
    (id: string) => {
      if (!canAdvance()) {
        return;
      }
      setAdditionalQuestionnaireId(id);
      goToStep('preview');
    },
    [canAdvance, goToStep],
  );

  const handleStepViolation = useCallback(
    (isViolating: boolean, violatedIds?: Set<string>) => {
      if (!isVisitCurrent()) {
        return;
      }
      handleViolation(isViolating, violatedIds);
    },
    [handleViolation, isVisitCurrent],
  );

  const goToContentQuestions = useCallback(() => goToStep('contentQuestions'), [goToStep]);
  const goToRobloxQuestions = useCallback(() => goToStep('robloxQuestions'), [goToStep]);

  // Reported from the handler rather than an effect, so a host never lags behind.
  const handleStepBusyChange = useCallback(
    (isBusy: boolean) => {
      const wasBusy = busyStepCountRef.current > 0;
      busyStepCountRef.current += isBusy ? 1 : -1;
      const isNowBusy = busyStepCountRef.current > 0;
      if (isNowBusy !== wasBusy) {
        setIsStepBusy(isNowBusy);
        onBusyChange?.(isNowBusy);
      }
    },
    [onBusyChange],
  );

  const handleStepBack = useCallback(() => {
    if (activeStepIndex === 0) {
      if (!isEmbedded) {
        // Like goToStep, so the page's overview opens at the top.
        document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
      }
      (onBackFromFirstStep ?? onCancel)();
      return;
    }
    goToStep(stepKeys[activeStepIndex - 1]);
  }, [
    activeStepIndex,
    goToStep,
    host.scrollContainerId,
    isEmbedded,
    onBackFromFirstStep,
    onCancel,
    stepKeys,
  ]);

  const handleRetryLoad = useCallback(() => {
    if (!questionnaireIdData) {
      void refetchQuestionnaireId();
    } else {
      void refetchQuestionnaire();
    }
  }, [questionnaireIdData, refetchQuestionnaire, refetchQuestionnaireId]);

  // Only completed steps are clickable; none while a step saves, submits or publishes.
  const handleStepClick = useCallback(
    (index: number) => {
      if (!isStepBusy && index >= 0 && index < activeStepIndex) {
        goToStep(stepKeys[index]);
      }
    },
    [activeStepIndex, goToStep, isStepBusy, stepKeys],
  );

  const stepContent = (
    <>
      {activeStepKey === 'gameDetails' && gameDetails !== undefined && (
        <GameDetailsStep
          universeId={universeId}
          gameDetails={gameDetails}
          onNext={handleGameDetailsComplete}
          onBusyChange={handleStepBusyChange}
          onContentShown={handleStepContentShown}
          onBack={handleStepBack}
          onCancel={onCancel}
          actionBarContainer={actionBarContainer}
        />
      )}

      {isQuestionnaireV2MainStep(activeStepKey) && (
        <MainQuestionnaire
          universeId={universeId}
          attemptId={attemptId}
          entryPoint={entryPoint}
          mainStep={activeStepKey}
          onNext={goToContentQuestions}
          onBack={handleStepBack}
          onCancel={onCancel}
          onComplete={handleMainQuestionnaireComplete}
          onBusyChange={handleStepBusyChange}
          onContentShown={handleStepContentShown}
          onActiveSectionChange={handleActiveSectionChange}
          onViolation={handleStepViolation}
          actionBarContainer={actionBarContainer}
          layout={layout}
          telemetryParameters={telemetryParameters}
        />
      )}

      {activeStepKey === 'robloxQuestions' && (
        <AdditionalQuestionnaire
          universeId={universeId}
          attemptId={attemptId}
          entryPoint={entryPoint}
          onComplete={handleAdditionalQuestionnaireComplete}
          onBusyChange={handleStepBusyChange}
          onContentShown={handleStepContentShown}
          onBack={goToContentQuestions}
          onCancel={onCancel}
          onViolation={handleStepViolation}
          onActiveSectionChange={isEmbedded ? handleActiveSectionChange : undefined}
          actionBarContainer={actionBarContainer}
          layout={layout}
          telemetryParameters={telemetryParameters}
        />
      )}

      {activeStepKey === 'preview' && (
        <QuestionnairePreviewV2
          universeId={universeId}
          mainQuestionnaireId={mainQuestionnaireId ?? ''}
          additionalQuestionnaireId={additionalQuestionnaireId ?? ''}
          onPublish={onComplete}
          onBack={goToRobloxQuestions}
          onCancel={onCancel}
          actionBarContainer={actionBarContainer}
          isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
          layout={layout}
          onBusyChange={handleStepBusyChange}
          onContentShown={handleStepContentShown}
          submitAction={submitAction}
          canSkipAgeVerification={canSkipAgeVerification}
        />
      )}
    </>
  );

  const pageGuidance = (
    <>
      {hasGuidance && isSideSheetOpen && !isMobile && (
        <GuidanceSideSheet
          onClose={() => setIsSideSheetOpen(false)}
          robloxGuidance={robloxGuidance}
          showViolationWarning={showViolationWarning}
          onDismissWarning={handleDismissWarning}
          actionBarContainer={actionBarContainer}
        />
      )}

      {hasGuidance && isMobile && (
        <GuidanceSideSheet
          open={isSideSheetOpen}
          onClose={() => setIsSideSheetOpen(false)}
          robloxGuidance={robloxGuidance}
          showViolationWarning={showViolationWarning}
          onDismissWarning={handleDismissWarning}
          actionBarContainer={actionBarContainer}
        />
      )}

      {hasGuidance && !isSideSheetOpen && (
        <GuidanceFloatingButton
          onClick={() => setIsSideSheetOpen(true)}
          actionBarContainer={actionBarContainer}
        />
      )}
    </>
  );

  const handleResetProposedQuestionnaire = useCallback(async () => {
    if (!questionnaireId || isStepBusy || isResetting) {
      return;
    }

    const requiresAppType = stepKeys.includes('appType');
    const resetAdditionalQuestionnaireId =
      additionalQuestionnaireData?.id ?? additionalQuestionnaireId;
    if (
      !resetAdditionalQuestionnaireId &&
      (isAdditionalQuestionnaireLoading ||
        isAdditionalQuestionnaireFetching ||
        isAdditionalQuestionnaireError)
    ) {
      return;
    }
    if (!resetAdditionalQuestionnaireId) {
      return;
    }
    setIsResetting(true);
    try {
      const resetSucceeded = await onResetProposedQuestionnaire?.({
        mainQuestionnaireId: questionnaireId,
        additionalQuestionnaireId: resetAdditionalQuestionnaireId,
      });
      if (resetSucceeded === false) {
        return;
      }

      // Resetting can invalidate any later step's required questionnaire IDs or selected
      // sections, so return to the first step after the answers are cleared successfully.
      goToStep(stepKeys[0]);

      if (!requiresAppType) {
        await refetchQuestionnaire();
      }
    } finally {
      setIsResetting(false);
    }
  }, [
    additionalQuestionnaireId,
    additionalQuestionnaireData?.id,
    isAdditionalQuestionnaireError,
    isAdditionalQuestionnaireFetching,
    isAdditionalQuestionnaireLoading,
    goToStep,
    isResetting,
    isStepBusy,
    onResetProposedQuestionnaire,
    questionnaireId,
    refetchQuestionnaire,
    stepKeys,
  ]);

  const displayedStepContent = isResetting ? <PageLoading /> : stepContent;

  if (isEmbedded) {
    // Room to scroll the last answers above the guidance button.
    const stepsPaddingBottomClass = isEmbeddedGuidanceAvailable
      ? 'padding-bottom-[calc(var(--size-800)+var(--gap-medium)*2)]'
      : 'padding-bottom-medium';
    // Studio's WebView padding already separates the steps from the panel.
    const embeddedLayout = (
      <div
        className={`flex gap-xlarge [.studio-webview_&]:gap-none height-full min-height-0 width-full${isGuidancePanelShown ? ' clip' : ''}`}>
        {/* In Studio the steps keep 640px, clipped until the WebView widens. */}
        <div
          className={`flex flex-col fill height-full min-height-0 min-width-0${isGuidancePanelShown ? ' [.studio-webview_&]:min-width-[640px]' : ''}`}>
          <div className='shrink-0 flex flex-col gap-xxlarge padding-bottom-medium [.studio-webview_&]:padding-x-xxlarge'>
            {proposalNotice !== undefined && activeStepKey !== 'preview' && (
              <div>{proposalNotice}</div>
            )}
            <EmbeddedQuestionnaireHeader isTitleOnly={proposalNotice !== undefined} />
          </div>
          <div className='relative flex flex-col fill min-height-0'>
            <div
              ref={scrollBodyRef}
              data-testid='questionnaire-scroll-body'
              className={EMBEDDED_SCROLL_BODY_CLASS_NAME}>
              <QuestionnaireStepFailureProvider value={stepFailureContext}>
                {/* Grows so a step's failure centers in the space under the stepper. */}
                {areEmbeddedStepsShown ? (
                  <div
                    className={`flex grow shrink-0 flex-col gap-large ${stepsPaddingBottomClass}`}>
                    <ModerationFeedbackAlert universeId={universeId} />
                    <QuestionnaireSectionSteps
                      navigation={{ steps, activeStepIndex, goToStep: handleStepClick }}
                      isKeyboardNavigable
                    />
                    <div className='flex grow flex-col min-width-0'>{displayedStepContent}</div>
                  </div>
                ) : (
                  <StepLoadFallback
                    hasFailed={hasEmbeddedLoadFailure}
                    isRetrying={isQuestionnaireIdFetching || isQuestionnaireFetching}
                    failureReason='questionnaireLoad'
                    onRetry={handleRetryLoad}
                    onCancel={onCancel}
                    skeleton={<QuestionnaireStepsSkeleton />}
                    loadingFooter={{ onBack: onBackFromFirstStep ?? onCancel }}
                    actionBarContainer={actionBarContainer}
                  />
                )}
              </QuestionnaireStepFailureProvider>
            </div>
            {isEmbeddedGuidanceAvailable && (
              <div className='absolute bottom-[var(--gap-medium)] right-[0px] [.studio-webview_&]:right-[var(--padding-xxlarge)]'>
                <EmbeddedGuidanceButton
                  isOpen={isGuidancePanelShown}
                  panelId={guidancePanelId}
                  onToggle={handleGuidanceToggle}
                />
              </div>
            )}
          </div>
          <div
            ref={setActionBarContainer}
            className='shrink-0 [.studio-webview_&]:padding-x-xxlarge'
          />
        </div>
        {isGuidancePanelShown && (
          <EmbeddedGuidancePanel
            id={guidancePanelId}
            robloxGuidance={robloxGuidance}
            showViolationWarning={showViolationWarning}
            onDismissWarning={handleDismissWarning}
            helpInfo={guidanceDetail?.helpInfo ?? null}
            helpInfoKey={guidanceDetail?.key}
            onBack={robloxGuidance || showViolationWarning ? handleGuidanceDetailBack : undefined}
          />
        )}
      </div>
    );
    // View details opens in the panel; phone-width creator hub keeps the help dialog.
    return (
      <QuestionnaireHelpInfoProvider value={isMobile ? null : openGuidanceDetail}>
        {embeddedLayout}
      </QuestionnaireHelpInfoProvider>
    );
  }

  if (isQuestionnaireIdError || isQuestionnaireError) {
    return (
      <FailureView
        message={translate('Message.FailedToLoadPage')}
        onReload={() => window.location.reload()}
      />
    );
  }

  if (isQuestionnaireIdLoading || isQuestionnaireLoading || !questionnaireData) {
    return <PageLoading />;
  }

  return (
    <div ref={wrapperRef} className='flex flex-col'>
      <div className='flex gap-xlarge fill' style={{ alignItems: 'flex-start' }}>
        <div className='flex flex-col gap-xlarge min-width-[0px] fill'>
          {isEditingProposedQuestionnaire && proposedSubmissionDate && (
            <Alert
              severity='Info'
              variant='Feedback'
              hasCloseAffordance={false}
              primaryActionLabel={translate('Action.ResetAnswers')}
              onPrimaryAction={handleResetProposedQuestionnaire}>
              {translate('Description.IarcQuestionnaireProposedDate', {
                date: formattedProposedSubmissionDate,
              })}
            </Alert>
          )}
          <div
            className='sticky top-[0px] padding-y-medium bg-surface-0 clip'
            style={{ zIndex: 10 }}>
            {/* Stepper hides its scrollbar only via `scrollbar-width`, which WebKit < 18.2 ignores. */}
            <Stepper
              className='[&::-webkit-scrollbar]:[display:none]'
              steps={steps}
              currentStepIndex={activeStepIndex}
              size='Medium'
            />
          </div>

          {displayedStepContent}
        </div>

        {pageGuidance}
      </div>
      <div
        ref={setActionBarContainer}
        className='sticky bottom-[0px] padding-y-large bg-surface-0'
        style={{ zIndex: 10 }}
      />
    </div>
  );
};

const STEPPER_NAMESPACES = [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
];
const TranslatedQuestionnaireStepperV2 = withTranslation(
  QuestionnaireStepperV2,
  STEPPER_NAMESPACES,
);
// The Game details step label is the only Publishing key, so page layouts don't load it.
const TranslatedGameDetailsQuestionnaireStepperV2 = withTranslation(QuestionnaireStepperV2, [
  ...STEPPER_NAMESPACES,
  TranslationNamespace.Publishing,
]);

const QuestionnaireStepperV2WithTranslations: FunctionComponent<QuestionnaireStepperV2Props> = (
  props,
) =>
  hasGameDetailsStep(props) ? (
    <TranslatedGameDetailsQuestionnaireStepperV2 {...props} />
  ) : (
    <TranslatedQuestionnaireStepperV2 {...props} />
  );

export default QuestionnaireStepperV2WithTranslations;
