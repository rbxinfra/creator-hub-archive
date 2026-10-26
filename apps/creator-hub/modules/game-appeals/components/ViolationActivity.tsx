import type { FC } from 'react';
import { StatusCodes } from '@rbx/core';
import { Alert, Button, Card, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useGameViolationDetails from '../hooks/useGameViolationDetails';
import useViolationText from '../hooks/useViolationText';
import AppealSentBy from './AppealSentBy';

type ViolationActivityProps = {
  universeId: number;
  violationId: string;
};

const ViolationActivity: FC<ViolationActivityProps> = ({ universeId, violationId }) => {
  const { translateWithNamespace } = useTranslation();
  const { getLabel, formatDate } = useViolationText();
  const detailsQuery = useGameViolationDetails(universeId, violationId);

  if (detailsQuery.isPending) {
    return (
      <ProgressCircle
        ariaLabel={translateWithNamespace(TranslationNamespace.Creations, 'Label.Loading')}
        size='Small'
        variant='Indeterminate'
      />
    );
  }
  const heading = (
    <h2 className='content-emphasis text-heading-small margin-none'>
      {translateWithNamespace(TranslationNamespace.SafetyControls, 'Heading.Activity')}
    </h2>
  );
  if (detailsQuery.isLoadingError) {
    const status = getResponseFromError(detailsQuery.error)?.status;
    // The list behind the rest of the page already decides whether this violation exists and who can see it.
    if (status === StatusCodes.NOT_FOUND || status === StatusCodes.FORBIDDEN) {
      return null;
    }
    return (
      <section className='flex flex-col gap-medium'>
        {heading}
        <div className='flex flex-col gap-small'>
          <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
            {translateWithNamespace(TranslationNamespace.Error, 'Heading.GenericError')}
          </Alert>
          <Button
            className='self-start'
            variant='Standard'
            size='Small'
            onClick={() => detailsQuery.refetch()}>
            {translateWithNamespace(TranslationNamespace.Error, 'Action.FailedToLoadPage')}
          </Button>
        </div>
      </section>
    );
  }
  const violation = detailsQuery.data;
  if (violation.appeals.length === 0) {
    return null;
  }
  return (
    <section className='flex flex-col gap-medium'>
      {heading}
      <Card variant='Emphasis' density='Compact'>
        <ol className='flex flex-col gap-medium margin-none padding-none [list-style:none] [&>*+*]:padding-top-medium [&>*+*]:[border-top:var(--stroke-standard)_solid_var(--color-stroke-default)]'>
          {violation.appeals.map((appeal, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- appeals have no id, and two can share a timestamp
            <li key={index} className='flex flex-col gap-xxlarge'>
              {appeal.state !== 'requested' && (
                <div className='flex flex-col gap-xsmall'>
                  <span className='content-emphasis text-title-medium'>
                    {translateWithNamespace(
                      TranslationNamespace.AppealsPortal,
                      appeal.state === 'denied' ? 'Label.AppealDenied' : 'Label.AppealAccepted',
                    )}
                  </span>
                  {appeal.decidedAt && (
                    <span className='content-muted text-body-small'>
                      {formatDate(appeal.decidedAt)}
                    </span>
                  )}
                  {appeal.state === 'denied' && (
                    <p className='content-default text-body-medium margin-none padding-top-small'>
                      {translateWithNamespace(
                        TranslationNamespace.SafetyControls,
                        'Description.AppealDeniedForIssue',
                        { issueType: getLabel(violation) },
                      )}
                    </p>
                  )}
                </div>
              )}
              <div className='flex flex-col gap-xsmall'>
                <span className='content-emphasis text-title-medium'>
                  {translateWithNamespace(
                    TranslationNamespace.AppealsPortal,
                    'Label.AppealRequested',
                  )}
                </span>
                <span className='content-muted text-body-small'>
                  {formatDate(appeal.createdAt)}
                </span>
                {appeal.submitterUserId !== undefined && (
                  <AppealSentBy userId={appeal.submitterUserId} />
                )}
                <p className='content-default text-body-medium margin-none padding-top-small'>
                  {translateWithNamespace(
                    TranslationNamespace.SafetyControls,
                    'Description.AppealReceived',
                  )}
                </p>
                {appeal.message && (
                  <div className='flex flex-col gap-small padding-top-small'>
                    <span className='content-emphasis text-title-small'>
                      {translateWithNamespace(
                        TranslationNamespace.SafetyControls,
                        'Label.CommentReceived',
                      )}
                    </span>
                    <p className='content-default text-body-medium margin-none padding-medium stroke-standard stroke-default radius-medium [white-space:pre-line]'>
                      {appeal.message}
                    </p>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
};

export default ViolationActivity;
