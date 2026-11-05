import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { Button, Icon, Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../../../constants/translationNamespaces';

export type TQuestionnaireStepSaveStatus = 'saving' | 'saved' | 'unsaved' | null;

interface QuestionnaireStepFooterProps {
  onCancel: () => void;
  /** Back is hidden when omitted. */
  onBack?: () => void;
  /** `Button` moves Cancel next to the primary action as a standard button. */
  cancelVariant?: 'Link' | 'Button';
  /** Short copy on the left, after the Cancel link when there is one. */
  description?: ReactNode;
  /** Disables Cancel and Back. */
  isExitDisabled?: boolean;
  /** Disables only Back. */
  isBackDisabled?: boolean;
  progress?: { completed: number; total: number };
  saveStatus?: TQuestionnaireStepSaveStatus;
  primaryAction?: {
    label: string;
    onClick: () => void;
    isDisabled?: boolean;
    isLoading?: boolean;
  };
}

const STATUS_SEPARATOR = '•';

/** The embedded step footer: Cancel, progress and save status, then Back and the primary action. */
const QuestionnaireStepFooter: FunctionComponent<QuestionnaireStepFooterProps> = ({
  onCancel,
  onBack,
  cancelVariant = 'Link',
  description,
  isExitDisabled = false,
  isBackDisabled = false,
  progress,
  saveStatus = null,
  primaryAction,
}) => {
  const { translate } = useTranslation();
  const isCancelLink = cancelVariant === 'Link';

  const statusItems: Array<{ key: string; content: ReactNode }> = [];
  if (progress) {
    statusItems.push({
      key: 'progress',
      content: translate('Label.SectionsCompleted', {
        completed: progress.completed.toString(),
        total: progress.total.toString(),
      }),
    });
  }
  if (saveStatus === 'saving') {
    statusItems.push({ key: 'save', content: translate('Progress.Saving') });
  } else if (saveStatus === 'saved') {
    statusItems.push({
      key: 'save',
      content: (
        <span className='flex items-center gap-xsmall'>
          <Icon name='icon-regular-check' size='XSmall' />
          <span>{translate('Label.Saved')}</span>
        </span>
      ),
    });
  } else if (saveStatus === 'unsaved') {
    statusItems.push({ key: 'save', content: translate('Label.UnsavedChanges') });
  }

  return (
    <div className='flex items-center justify-between gap-small padding-top-medium'>
      {/* Long locales wrap the status rather than squeezing the buttons. */}
      <div className='flex wrap items-center gap-xsmall min-width-0 text-body-small content-muted'>
        {isCancelLink && (
          <Link
            as='button'
            size='Small'
            underline='always'
            onClick={onCancel}
            disabled={isExitDisabled}
            className='content-muted'>
            {translate('Button.Cancel')}
          </Link>
        )}
        {statusItems.map(({ key, content }, index) => (
          <React.Fragment key={key}>
            {(isCancelLink || index > 0) && <span aria-hidden>{STATUS_SEPARATOR}</span>}
            <span>{content}</span>
          </React.Fragment>
        ))}
        {description !== undefined && <span>{description}</span>}
      </div>
      <div className='flex shrink-0 gap-small'>
        {!isCancelLink && (
          <Button variant='Standard' size='Small' onClick={onCancel} isDisabled={isExitDisabled}>
            {translate('Button.Cancel')}
          </Button>
        )}
        {onBack && (
          <Button
            variant='Standard'
            size='Small'
            onClick={onBack}
            isDisabled={isExitDisabled || isBackDisabled}>
            {translate('Button.Back')}
          </Button>
        )}
        {primaryAction && (
          <Button
            variant='Emphasis'
            size='Small'
            onClick={primaryAction.onClick}
            isDisabled={primaryAction.isDisabled}
            isLoading={primaryAction.isLoading}>
            {primaryAction.label}
          </Button>
        )}
      </div>
    </div>
  );
};

export default withTranslation(QuestionnaireStepFooter, [
  TranslationNamespace.DeveloperQuestionnaire,
]);
