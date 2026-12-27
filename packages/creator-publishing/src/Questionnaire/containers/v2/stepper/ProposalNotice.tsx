import type { FunctionComponent } from 'react';
import React from 'react';
import { Alert, Link, ProgressCircle } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import formatProposedSubmissionDate from '../../../utils/formatProposedSubmissionDate';

interface ProposalNoticeProps {
  submittedUtc?: Date | null;
  /** Clears the answers so the creator can start over. */
  onReset: () => void;
  isResetting: boolean;
}

/** Above the steps while the creator edits a moderator's proposed answers. */
const ProposalNotice: FunctionComponent<ProposalNoticeProps> = ({
  submittedUtc,
  onReset,
  isResetting,
}) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const resetLabel = translate('Action.ResetAnswers');

  return (
    <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
      <span className='flex wrap items-center justify-between gap-x-medium gap-y-xsmall width-full'>
        <span>
          {translate('Description.IarcQuestionnaireProposedDate', {
            date: formatProposedSubmissionDate(submittedUtc, locale),
          })}
        </span>
        <span className='flex items-center gap-xsmall'>
          {isResetting && (
            <ProgressCircle size='Small' variant='Indeterminate' ariaLabel={resetLabel} />
          )}
          <Link
            as='button'
            size='Small'
            underline='always'
            onClick={onReset}
            disabled={isResetting}
            aria-busy={isResetting}>
            {resetLabel}
          </Link>
        </span>
      </span>
    </Alert>
  );
};

export default ProposalNotice;
