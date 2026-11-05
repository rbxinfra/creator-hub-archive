import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TStepperStep, TStepperStepState } from '@rbx/foundation-ui';
import { Stepper } from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import QuestionnaireSectionSteps from '../../../components/QuestionnaireSectionSteps';
import FailureView from '../../../components/shared/FailureView';
import PageLoading from '../../../components/shared/PageLoading';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../../contexts/QuestionnaireHostContext';
import useIsBelowMediumViewport from '../../../hooks/useIsBelowMediumViewport';
import convertToRobloxLocale from '../../../utils/localizationHelper';
import { useLatestQuestionnaireId, useQuestionnaire } from '../../../utils/queries';
import type { QuestionnaireStepView } from '../../../utils/questionnaireEvents';
import type { TPublishingQuestionnaireGameDetails } from '../../PublishingQuestionnaire';
import ModerationFeedbackAlert from '../ModerationFeedbackAlert';
import AdditionalQuestionnaire from './AdditionalQuestionnaire';
import EmbeddedQuestionnaireHeader from './EmbeddedQuestionnaireHeader';
import GameDetailsStep from './GameDetailsStep';
import GuidanceSideSheet, { GuidanceFloatingButton } from './GuidanceSideSheet';
import MainQuestionnaire from './MainQuestionnaire';
import QuestionnairePreviewV2 from './QuestionnairePreviewV2';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
import {
  getQuestionnaireV2StepKeys,
  isQuestionnaireV2MainStep,
  type TQuestionnaireV2StepKey,
} from './questionnaireV2Steps';
import StepLoadFallback from './StepLoadFallback';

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
  /** Reports whether a step's submit or publish is in flight. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Extra parameters for the steps' section and question view events. */
  telemetryParameters?: Readonly<Record<string, string>>;
  /** Called once per step visit, including revisits, when the step's content shows. */
  onStepViewed?: (view: QuestionnaireStepView) => void;
  /** Adds a Game details step first. `Embedded` only. */
  gameDetails?: TPublishingQuestionnaireGameDetails;
  submitAction?: 'Publish' | 'Submit';
  canSkipAgeVerification?: boolean;
}

const hasGameDetailsStep = ({
  layout,
  gameDetails,
}: Pick<QuestionnaireStepperV2Props, 'layout' | 'gameDetails'>): boolean =>
  layout === 'Embedded' && gameDetails !== undefined;

const getEmbeddedStepState = (index: number, activeIndex: number): TStepperStepState => {
  if (index < activeIndex) {
    return 'complete';
  }
  return index === activeIndex ? 'current' : 'upcoming';
};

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
  gameDetails,
  submitAction,
  canSkipAgeVerification,
}) => {
  const isEmbedded = layout === 'Embedded';
  const showsGameDetailsStep = hasGameDetailsStep({ layout, gameDetails });
  const { locale } = useLocalization();
  const { translate, translateWithNamespace } = useTranslation();
  const host = useQuestionnaireHost();
  const localeCode = convertToRobloxLocale(locale);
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
  const shouldUseAppTypeQuestion = (questionnaireData?.sections?.length ?? 0) === 1;
  const mainQuestionsLabel = isOverEighteenQuestionnaire
    ? translate('Stepper.IARCQuestions')
    : translate('Stepper.ContentQuestions');
  const stepKeys = useMemo(
    () =>
      getQuestionnaireV2StepKeys({
        hasAppTypeStep: shouldUseAppTypeQuestion,
        hasGameDetailsStep: showsGameDetailsStep,
      }),
    [showsGameDetailsStep, shouldUseAppTypeQuestion],
  );
  const [selectedStepKey, setSelectedStepKey] = useState<TQuestionnaireV2StepKey | null>(null);
  const activeStepKey =
    selectedStepKey !== null && stepKeys.includes(selectedStepKey) ? selectedStepKey : stepKeys[0];
  const activeStepIndex = stepKeys.indexOf(activeStepKey);
  const steps: TStepperStep[] = useMemo(() => {
    const labels: Record<Exclude<TQuestionnaireV2StepKey, 'gameDetails'>, string> = {
      appType: translate('Stepper.AppType'),
      contentQuestions: mainQuestionsLabel,
      robloxQuestions: translate('Stepper.RobloxQuestions'),
      preview: translate('Stepper.Preview'),
    };
    return stepKeys.map((key, index) => ({
      id: key,
      label:
        key === 'gameDetails'
          ? translateWithNamespace(TranslationNamespace.Publishing, 'Heading.GameDetails')
          : labels[key],
      // Explicit states make completed steps clickable in `QuestionnaireSectionSteps`.
      ...(isEmbedded ? { state: getEmbeddedStepState(index, activeStepIndex) } : {}),
    }));
  }, [
    activeStepIndex,
    isEmbedded,
    mainQuestionsLabel,
    stepKeys,
    translate,
    translateWithNamespace,
  ]);
  const [mainQuestionnaireId, setMainQuestionnaireId] = useState<string | null>(null);
  const [additionalQuestionnaireId, setAdditionalQuestionnaireId] = useState<string | null>(null);
  const isMobile = useIsBelowMediumViewport();
  const [isSideSheetOpen, setIsSideSheetOpen] = useState(!isMobile);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [actionBarContainer, setActionBarContainer] = useState<HTMLDivElement | null>(null);
  const [isViolatingGuidelines, setIsViolatingGuidelines] = useState(false);
  const [violatedSectionIds, setViolatedSectionIds] = useState<Set<string>>(new Set());
  const [warningDismissed, setWarningDismissed] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const busyStepCountRef = useRef(0);
  const [isStepBusy, setIsStepBusy] = useState(false);
  // Changes on every step change, so each visit can tell itself apart from later ones.
  const [navigationId, setNavigationId] = useState(0);
  const navigationIdRef = useRef(0);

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
      if (isEmbedded) {
        if (scrollBodyRef.current) {
          scrollBodyRef.current.scrollTop = 0;
        }
      } else {
        document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
      }
    },
    [host.scrollContainerId, isEmbedded],
  );

  // Build a flat map of sectionId → RobloxGuidanceFormatted from all sections
  // (including child sections nested inside question options).
  const sectionGuidanceMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (!questionnaireData?.sections) {
      return map;
    }

    const collectSections = (sections: typeof questionnaireData.sections) => {
      sections.forEach((section) => {
        if (section.id && section.metadata?.RobloxGuidanceFormatted) {
          map[section.id] = section.metadata.RobloxGuidanceFormatted;
        }
        if (section.questions) {
          section.questions.forEach((question) => {
            if ('options' in question && Array.isArray(question.options)) {
              (question.options as Array<{ childSections?: typeof questionnaireData.sections }>) // oxlint-disable-line typescript/no-unsafe-type-assertion -- narrowing options with childSections
                .forEach((option) => {
                  if (option.childSections) {
                    collectSections(option.childSections);
                  }
                });
            }
          });
        }
      });
    };

    collectSections(questionnaireData.sections);
    return map;
  }, [questionnaireData]);

  // On step 0 (App Type), activeSectionId is null because MainQuestionnaire
  // only triggers onActiveSectionChange from the accordion in step 1.
  // Fall back to the first section's ID so guidance still appears.
  const appTypeSectionId = questionnaireData?.sections?.[0]?.id ?? null;
  const effectiveSectionId =
    activeSectionId ?? (activeStepKey === 'appType' ? appTypeSectionId : null);
  const robloxGuidance = effectiveSectionId ? (sectionGuidanceMap[effectiveSectionId] ?? '') : '';

  const handleActiveSectionChange = useCallback((sectionId: string | null) => {
    setActiveSectionId(sectionId);
    setWarningDismissed(false);
  }, []);

  const handleViolation = useCallback((isViolating: boolean, violatedIds?: Set<string>) => {
    setIsViolatingGuidelines(isViolating);
    setViolatedSectionIds(violatedIds ?? new Set());
    setWarningDismissed(false);
    if (isViolating) {
      setIsSideSheetOpen(true);
    }
  }, []);

  const isActiveSectionViolated =
    isViolatingGuidelines && !!effectiveSectionId && violatedSectionIds.has(effectiveSectionId);
  const showViolationWarning = isActiveSectionViolated && !warningDismissed;

  const handleDismissWarning = useCallback(() => {
    setWarningDismissed(true);
  }, []);

  const isOnMainQuestionnaire = isQuestionnaireV2MainStep(activeStepKey);
  const hasGuidance = isOnMainQuestionnaire && !!robloxGuidance;

  useEffect(() => {
    if (!hasGuidance) {
      // oxlint-disable-next-line react/set-state-in-effect -- syncing side sheet visibility to guidance/mobile state
      setIsSideSheetOpen(false);
      return;
    }
    setIsSideSheetOpen(!isMobile);
  }, [effectiveSectionId, isMobile, hasGuidance]);

  // A failed background refetch keeps the loaded data, so only missing data blocks the flow.
  const hasEmbeddedLoadFailure =
    (isQuestionnaireIdError && !questionnaireIdData) ||
    (isQuestionnaireError && !questionnaireData);
  const areEmbeddedStepsShown = !hasEmbeddedLoadFailure && !!questionnaireData;

  // Steps call this once their content, not a loading or failure view, shows; one view per visit.
  const lastViewedNavigationIdRef = useRef<number | null>(null);
  const handleStepContentShown = useCallback(() => {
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

  // Embedded steps ignore a submit that settles after the creator left the visit it started on.
  const isVisitCurrent = useCallback(
    () => !isEmbedded || navigationIdRef.current === navigationId,
    [isEmbedded, navigationId],
  );

  const handleMainQuestionnaireComplete = useCallback(
    (id: string) => {
      if (!isVisitCurrent()) {
        return;
      }
      setMainQuestionnaireId(id);
      goToStep('robloxQuestions');
    },
    [goToStep, isVisitCurrent],
  );

  const handleGameDetailsComplete = useCallback(() => {
    if (!isVisitCurrent()) {
      return;
    }
    goToStep(stepKeys[activeStepIndex + 1]);
  }, [activeStepIndex, goToStep, isVisitCurrent, stepKeys]);

  const handleAdditionalQuestionnaireComplete = useCallback(
    (id: string) => {
      if (!isVisitCurrent()) {
        return;
      }
      setAdditionalQuestionnaireId(id);
      goToStep('preview');
    },
    [goToStep, isVisitCurrent],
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
    void refetchQuestionnaireId();
    if (questionnaireId !== undefined) {
      void refetchQuestionnaire();
    }
  }, [questionnaireId, refetchQuestionnaire, refetchQuestionnaireId]);

  // Only completed steps are clickable; none while a step submits or publishes.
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
          onViolation={handleViolation}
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
          onViolation={handleViolation}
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

  if (isEmbedded) {
    return (
      <div className='flex flex-col height-full min-height-0 width-full'>
        <div className='shrink-0 padding-bottom-medium [.studio-webview_&]:padding-x-xxlarge'>
          <EmbeddedQuestionnaireHeader />
        </div>
        <div
          ref={scrollBodyRef}
          data-testid='questionnaire-scroll-body'
          className='flex flex-col fill min-height-0 scroll-y [.studio-webview_&]:padding-x-xxlarge'>
          {areEmbeddedStepsShown ? (
            <div className='flex shrink-0 flex-col gap-large padding-bottom-medium'>
              <ModerationFeedbackAlert universeId={universeId} />
              <QuestionnaireSectionSteps
                navigation={{ steps, activeStepIndex, goToStep: handleStepClick }}
                isKeyboardNavigable
              />
              <div className='flex flex-col min-width-0'>{stepContent}</div>
            </div>
          ) : (
            <StepLoadFallback
              isLoading={
                !hasEmbeddedLoadFailure || isQuestionnaireIdFetching || isQuestionnaireFetching
              }
              onRetry={handleRetryLoad}
              onBack={onBackFromFirstStep ?? onCancel}
              onCancel={onCancel}
              actionBarContainer={actionBarContainer}
            />
          )}
        </div>
        <div
          ref={setActionBarContainer}
          className='shrink-0 [.studio-webview_&]:padding-x-xxlarge'
        />
      </div>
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

          {stepContent}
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
