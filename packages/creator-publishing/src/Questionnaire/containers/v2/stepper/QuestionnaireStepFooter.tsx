import type { FunctionComponent, ReactNode, Ref } from 'react';
import React from 'react';
import { Button, Icon, Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../../../constants/translationNamespaces';

/** `failed` is a save that didn't land; `offline` is one that failed while offline. */
export type TQuestionnaireStepSaveStatus =
  | 'saving'
  | 'saved'
  | 'unsaved'
  | 'failed'
  | 'offline'
  | null;

interface QuestionnaireStepFooterAction {
  label: string;
  onClick: () => void;
  isDisabled?: boolean;
  isLoading?: boolean;
}

export interface QuestionnaireStepFooterProps {
  /** Cancel is hidden when omitted. */
  onCancel?: () => void;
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
  /** Retries a `failed` save. */
  onRetrySave?: () => void;
  /** Standard buttons before the primary action. */
  secondaryActions?: readonly QuestionnaireStepFooterAction[];
  primaryAction?: QuestionnaireStepFooterAction;
  primaryActionRef?: Ref<HTMLButtonElement>;
}

const STATUS_SEPARATOR = '•';
const NO_ACTIONS: readonly QuestionnaireStepFooterAction[] = [];

/** Figma's 18px separator cell, about 11px each side of the dot with the row gap. */
const StatusSeparator = () => (
  <span aria-hidden className='flex shrink-0 justify-center width-450'>
    {STATUS_SEPARATOR}
  </span>
);

const WarningIcon = () => (
  <Icon name='icon-filled-triangle-exclamation' size='XSmall' className='content-system-warning' />
);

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
  onRetrySave,
  secondaryActions = NO_ACTIONS,
  primaryAction,
  primaryActionRef,
}) => {
  const { translate } = useTranslation();
  const isCancelLink = onCancel !== undefined && cancelVariant === 'Link';
  const isCancelButton = onCancel !== undefined && cancelVariant === 'Button';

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
  } else if (saveStatus === 'failed') {
    statusItems.push({
      key: 'save',
      content: (
        <span className='flex items-center gap-xsmall'>
          <WarningIcon />
          <span>{translate('Label.CouldNotSave')}</span>
          {onRetrySave && (
            <Link
              as='button'
              size='Small'
              underline='always'
              onClick={onRetrySave}
              className='content-muted'>
              {translate('Action.RetrySave')}
            </Link>
          )}
        </span>
      ),
    });
  } else if (saveStatus === 'offline') {
    statusItems.push({
      key: 'save',
      content: (
        <span className='flex items-center gap-xsmall'>
          <WarningIcon />
          <span>{translate('Label.Offline')}</span>
          <StatusSeparator />
          <span>{translate('Label.DataStoredLocally')}</span>
        </span>
      ),
    });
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
            {(isCancelLink || index > 0) && <StatusSeparator />}
            <span>{content}</span>
          </React.Fragment>
        ))}
        {description !== undefined && <span>{description}</span>}
      </div>
      <div className='flex shrink-0 gap-small'>
        {isCancelButton && (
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
        {secondaryActions.map((action) => (
          <Button
            key={action.label}
            variant='Standard'
            size='Small'
            onClick={action.onClick}
            isDisabled={action.isDisabled}
            isLoading={action.isLoading}>
            {action.label}
          </Button>
        ))}
        {primaryAction && (
          <Button
            ref={primaryActionRef}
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
