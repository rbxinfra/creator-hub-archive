import type { FunctionComponent, ReactNode } from 'react';
import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { TStepperStep } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import QuestionnaireSectionSteps from '../../../components/QuestionnaireSectionSteps';
import FailureView from '../../../components/shared/FailureView';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { useQuestionnaireStepFailure } from '../../../contexts/QuestionnaireStepFailureContext';
import type { QuestionnaireStepFailureReason } from '../../../utils/questionnaireEvents';
import QuestionnaireStepFooter, {
  type QuestionnaireStepFooterProps,
} from './QuestionnaireStepFooter';
import StepActionBarPortal from './StepActionBarPortal';
import StepSkeleton from './StepSkeleton';

const noop = () => {};

/** The stepper on its first step, or a stand-in until its steps are known, over a step skeleton. */
export const QuestionnaireStepsSkeleton: FunctionComponent<{ steps?: TStepperStep[] }> = ({
  steps,
}) => (
  <>
    {steps ? (
      <QuestionnaireSectionSteps navigation={{ steps, activeStepIndex: 0, goToStep: noop }} />
    ) : (
      <StepSkeleton className='width-full height-800' />
    )}
    <StepSkeleton className='width-full height-1800' />
  </>
);

interface StepLoadFallbackProps {
  /** Shows the failure; otherwise the loading skeleton. */
  hasFailed: boolean;
  /** Keeps the failure up while a retry runs, with its retry button loading. */
  isRetrying?: boolean;
  /** Logged each time the failure shows and each time it is retried. */
  failureReason: QuestionnaireStepFailureReason;
  onRetry: () => void;
  onCancel: () => void;
  failureTitle?: string;
  failureDescription?: string;
  retryLabel?: string;
  /** Adds to the failure footer, which always has Cancel and the retry. */
  failureFooter?: Pick<
    QuestionnaireStepFooterProps,
    'onBack' | 'saveStatus' | 'isExitDisabled' | 'secondaryActions'
  >;
  /** Stands in for the step's content while it loads. */
  skeleton?: ReactNode;
  /** Shows above the loading skeleton, outside its scroll. Inline footers only. */
  loadingHeader?: ReactNode;
  /** The step's exits while it loads, which can replace `onCancel`; the rest waits for its content. */
  loadingFooter?: Pick<QuestionnaireStepFooterProps, 'onCancel' | 'onBack' | 'cancelVariant'>;
  /** The stepper footer the actions portal into. */
  actionBarContainer?: HTMLElement | null;
  /** Renders the actions below the body when there is no stepper footer. */
  isFooterInline?: boolean;
}

/** Loading and failure states for embedded steps, which always keep Cancel available. */
const StepLoadFallback: FunctionComponent<StepLoadFallbackProps> = ({
  hasFailed,
  isRetrying = false,
  failureReason,
  onRetry,
  onCancel,
  failureTitle,
  failureDescription,
  retryLabel,
  failureFooter,
  skeleton,
  loadingHeader,
  loadingFooter,
  actionBarContainer,
  isFooterInline = false,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const { onFailure, onFailureShownChange } = useQuestionnaireStepFailure();
  const onFailureRef = useRef(onFailure);
  useLayoutEffect(() => {
    onFailureRef.current = onFailure;
  });

  // A failed retry logs the failure again.
  const isFailureSettled = hasFailed && !isRetrying;
  useEffect(() => {
    if (isFailureSettled) {
      onFailureRef.current?.({ reason: failureReason, isRetry: false });
    }
  }, [failureReason, isFailureSettled]);

  useEffect(() => {
    onFailureShownChange?.(hasFailed);
  }, [hasFailed, onFailureShownChange]);
  useEffect(() => () => onFailureShownChange?.(false), [onFailureShownChange]);

  const retryButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // A failure that replaced the focused control, such as Submit, would leave focus on the page.
    const { activeElement } = document;
    if (hasFailed && (activeElement === null || activeElement === document.body)) {
      retryButtonRef.current?.focus();
    }
  }, [hasFailed]);

  const handleRetry = useCallback(() => {
    if (isRetrying) {
      return;
    }
    onFailureRef.current?.({ reason: failureReason, isRetry: true });
    onRetry();
  }, [failureReason, isRetrying, onRetry]);

  const body = hasFailed ? (
    <FailureView
      variant='Embedded'
      title={failureTitle ?? translate('Heading.StepFailedToLoad')}
      message={
        failureDescription ??
        translateWithNamespace(TranslationNamespace.Publishing, 'Description.RefreshToTryAgain')
      }
    />
  ) : (
    // Skeletons are hidden from assistive tech, so the wrapper names the load; nothing in it works.
    <output
      aria-label={translateWithNamespace(TranslationNamespace.Creations, 'Label.Loading')}
      className='flex flex-col'>
      <div inert className='flex flex-col gap-large'>
        {skeleton ?? <StepSkeleton className='width-full height-1800' />}
      </div>
    </output>
  );
  const footer = hasFailed ? (
    <QuestionnaireStepFooter
      onCancel={onCancel}
      {...failureFooter}
      primaryAction={{
        label:
          retryLabel ?? translateWithNamespace(TranslationNamespace.Publishing, 'Action.Refresh'),
        onClick: handleRetry,
        isLoading: isRetrying,
      }}
      primaryActionRef={retryButtonRef}
    />
  ) : (
    <QuestionnaireStepFooter onCancel={onCancel} {...loadingFooter} />
  );

  if (isFooterInline) {
    // Matches the stepper's layout, so nothing moves when the steps open.
    return (
      <div className='flex flex-col height-full min-height-0 width-full'>
        {!hasFailed && loadingHeader !== undefined && (
          <div className='shrink-0 padding-bottom-medium [.studio-webview_&]:padding-x-xxlarge'>
            {loadingHeader}
          </div>
        )}
        <div className='flex flex-col fill min-height-0 scroll-y [.studio-webview_&]:padding-x-xxlarge'>
          {body}
        </div>
        <div className='shrink-0 [.studio-webview_&]:padding-x-xxlarge'>{footer}</div>
      </div>
    );
  }

  return (
    <>
      {body}
      <StepActionBarPortal container={actionBarContainer}>{footer}</StepActionBarPortal>
    </>
  );
};

export default withTranslation(StepLoadFallback, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
  TranslationNamespace.Publishing,
  TranslationNamespace.Creations,
]);
