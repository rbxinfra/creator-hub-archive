import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TStepperStep } from '@rbx/foundation-ui';
import { Stepper } from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import FailureView from '../../../components/shared/FailureView';
import PageLoading from '../../../components/shared/PageLoading';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../../contexts/QuestionnaireHostContext';
import useIsBelowMediumViewport from '../../../hooks/useIsBelowMediumViewport';
import convertToRobloxLocale from '../../../utils/localizationHelper';
import { useLatestQuestionnaireId, useQuestionnaire } from '../../../utils/queries';
import AdditionalQuestionnaire from './AdditionalQuestionnaire';
import GuidanceSideSheet, { GuidanceFloatingButton } from './GuidanceSideSheet';
import MainQuestionnaire from './MainQuestionnaire';
import QuestionnairePreviewV2 from './QuestionnairePreviewV2';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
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
  /** Reports whether publishing is in flight. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Extra parameters for the steps' section and question view events. */
  telemetryParameters?: Readonly<Record<string, string>>;
}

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
}) => {
  const isEmbedded = layout === 'Embedded';
  const { locale } = useLocalization();
  const { translate } = useTranslation();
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
  const steps: TStepperStep[] = useMemo(
    () =>
      shouldUseAppTypeQuestion
        ? [
            { label: translate('Stepper.AppType') },
            { label: mainQuestionsLabel },
            { label: translate('Stepper.RobloxQuestions') },
            { label: translate('Stepper.Preview') },
          ]
        : [
            { label: mainQuestionsLabel },
            { label: translate('Stepper.RobloxQuestions') },
            { label: translate('Stepper.Preview') },
          ],
    [shouldUseAppTypeQuestion, translate, mainQuestionsLabel],
  );
  const additionalStepIndex = shouldUseAppTypeQuestion ? 2 : 1;
  const previewStepIndex = shouldUseAppTypeQuestion ? 3 : 2;
  const [activeStep, setActiveStep] = useState(0);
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

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) {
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
  }, []);

  // Wrapper that changes the step and resets the active section in the same
  // synchronous event-handler batch.  Using a useEffect to reset would race
  // with the child QuestionnaireAccordions effect that sets the initial
  // section on mount (React runs child effects before parent effects).
  const goToStep = useCallback(
    (step: number | ((current: number) => number)) => {
      setActiveStep(step);
      setActiveSectionId(null);
      setIsViolatingGuidelines(false);
      setViolatedSectionIds(new Set());
      setWarningDismissed(false);
      document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
    },
    [host.scrollContainerId],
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
    activeSectionId ?? (shouldUseAppTypeQuestion && activeStep === 0 ? appTypeSectionId : null);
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

  const isOnMainQuestionnaire = activeStep < additionalStepIndex;
  const hasGuidance = isOnMainQuestionnaire && !!robloxGuidance;

  useEffect(() => {
    if (!hasGuidance) {
      // oxlint-disable-next-line react/set-state-in-effect -- syncing side sheet visibility to guidance/mobile state
      setIsSideSheetOpen(false);
      return;
    }
    setIsSideSheetOpen(!isMobile);
  }, [effectiveSectionId, isMobile, hasGuidance]);

  const handleMainQuestionnaireComplete = (id: string) => {
    setMainQuestionnaireId(id);
    goToStep(additionalStepIndex);
  };

  const handleAdditionalQuestionnaireComplete = (id: string) => {
    setAdditionalQuestionnaireId(id);
    goToStep(previewStepIndex);
  };

  const handleStepBack = useCallback(() => {
    if (activeStep === 0) {
      if (!isEmbedded) {
        // Like goToStep, so the page's overview opens at the top.
        document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
      }
      (onBackFromFirstStep ?? onCancel)();
      return;
    }
    goToStep(activeStep - 1);
  }, [activeStep, goToStep, host.scrollContainerId, isEmbedded, onBackFromFirstStep, onCancel]);

  const handleRetryLoad = useCallback(() => {
    void refetchQuestionnaireId();
    if (questionnaireId !== undefined) {
      void refetchQuestionnaire();
    }
  }, [questionnaireId, refetchQuestionnaire, refetchQuestionnaireId]);

  if (isEmbedded) {
    // A failed background refetch keeps the loaded data, so only missing data blocks the flow.
    const hasLoadFailure =
      (isQuestionnaireIdError && !questionnaireIdData) ||
      (isQuestionnaireError && !questionnaireData);
    if (hasLoadFailure || !questionnaireData) {
      return (
        <StepLoadFallback
          isLoading={!hasLoadFailure || isQuestionnaireIdFetching || isQuestionnaireFetching}
          onRetry={handleRetryLoad}
          onBack={onBackFromFirstStep ?? onCancel}
          onCancel={onCancel}
          isFooterInline
        />
      );
    }
  } else if (isQuestionnaireIdError || isQuestionnaireError) {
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
            className='sticky top-[0px] padding-y-medium bg-surface-0 [.studio-webview_&]:bg-[var(--studio-background-color)] clip'
            style={{ zIndex: 10 }}>
            {/* Stepper hides its scrollbar only via `scrollbar-width`, which WebKit < 18.2 ignores. */}
            <Stepper
              className='[&::-webkit-scrollbar]:[display:none]'
              steps={steps}
              currentStepIndex={activeStep}
              size='Medium'
            />
          </div>

          {activeStep < additionalStepIndex && (
            <MainQuestionnaire
              universeId={universeId}
              attemptId={attemptId}
              entryPoint={entryPoint}
              activeStep={activeStep}
              onNext={() => goToStep((current) => current + 1)}
              onBack={handleStepBack}
              onCancel={onCancel}
              onComplete={handleMainQuestionnaireComplete}
              onActiveSectionChange={handleActiveSectionChange}
              onViolation={handleViolation}
              actionBarContainer={actionBarContainer}
              layout={layout}
              telemetryParameters={telemetryParameters}
            />
          )}

          {activeStep === additionalStepIndex && (
            <AdditionalQuestionnaire
              universeId={universeId}
              attemptId={attemptId}
              entryPoint={entryPoint}
              onComplete={handleAdditionalQuestionnaireComplete}
              onBack={() => goToStep(additionalStepIndex - 1)}
              onCancel={onCancel}
              onViolation={handleViolation}
              actionBarContainer={actionBarContainer}
              layout={layout}
              telemetryParameters={telemetryParameters}
            />
          )}

          {activeStep === previewStepIndex && (
            <QuestionnairePreviewV2
              universeId={universeId}
              mainQuestionnaireId={mainQuestionnaireId ?? ''}
              additionalQuestionnaireId={additionalQuestionnaireId ?? ''}
              onPublish={onComplete}
              onBack={() => goToStep(additionalStepIndex)}
              onCancel={onCancel}
              actionBarContainer={actionBarContainer}
              isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
              layout={layout}
              onBusyChange={onBusyChange}
            />
          )}
        </div>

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
      </div>
      <div
        ref={(node: HTMLDivElement | null) => {
          setActionBarContainer(node);
        }}
        className='sticky bottom-[0px] padding-y-large bg-surface-0 [.studio-webview_&]:bg-[var(--studio-background-color)]'
        style={{ zIndex: 10 }}
      />
    </div>
  );
};

export default withTranslation(QuestionnaireStepperV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
