import type { FunctionComponent } from 'react';
import React, { useEffect } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import FailureView from '../../../components/shared/FailureView';
import PageLoading from '../../../components/shared/PageLoading';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { useQuestionnaireStepFailure } from '../../../contexts/QuestionnaireStepFailureContext';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import StepActionBarPortal from './StepActionBarPortal';

interface StepLoadFallbackProps {
  /** Shows a spinner while loading or retrying; otherwise the failure with a retry. */
  isLoading: boolean;
  onRetry: () => void;
  onBack: () => void;
  onCancel: () => void;
  /** The stepper footer the exits portal into. */
  actionBarContainer?: HTMLElement | null;
  /** Renders the exits below the body when there is no stepper footer. */
  isFooterInline?: boolean;
}

/** Loading and failure states for embedded steps, which always keep Cancel and Back available. */
const StepLoadFallback: FunctionComponent<StepLoadFallbackProps> = ({
  isLoading,
  onRetry,
  onBack,
  onCancel,
  actionBarContainer,
  isFooterInline = false,
}) => {
  const { translate } = useTranslation();
  const { onFailureShownChange } = useQuestionnaireStepFailure();

  useEffect(() => {
    onFailureShownChange?.(!isLoading);
  }, [isLoading, onFailureShownChange]);
  useEffect(() => () => onFailureShownChange?.(false), [onFailureShownChange]);

  const body = isLoading ? (
    <PageLoading />
  ) : (
    <FailureView message={translate('Message.FailedToLoadPage')} onReload={onRetry} />
  );
  const footer = <QuestionnaireStepFooter onCancel={onCancel} onBack={onBack} />;

  if (isFooterInline) {
    return (
      <div className='flex flex-col height-full min-height-0 width-full'>
        <div className='flex flex-col fill min-height-0 scroll-y'>{body}</div>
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
]);
