import type { FunctionComponent } from 'react';
import React from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import FailureView from '../../../components/shared/FailureView';
import PageLoading from '../../../components/shared/PageLoading';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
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

  const footer = (
    <div className='flex justify-between items-center gap-medium padding-top-medium'>
      <Button variant='Utility' size='Medium' onClick={onCancel}>
        {translate('Button.Cancel')}
      </Button>
      <Button variant='Utility' size='Medium' onClick={onBack}>
        {translate('Button.Back')}
      </Button>
    </div>
  );

  return (
    <>
      {isLoading ? (
        <PageLoading />
      ) : (
        <FailureView message={translate('Message.FailedToLoadPage')} onReload={onRetry} />
      )}
      {isFooterInline ? (
        footer
      ) : (
        <StepActionBarPortal container={actionBarContainer}>{footer}</StepActionBarPortal>
      )}
    </>
  );
};

export default withTranslation(StepLoadFallback, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
