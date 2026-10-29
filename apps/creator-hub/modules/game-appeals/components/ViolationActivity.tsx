import { Fragment, type FC } from 'react';
import { StatusCodes } from '@rbx/core';
import { Alert, Button, Card, ProgressCircle, Timeline, TimelineItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useGameViolationDetails from '../hooks/useGameViolationDetails';
import useViolationText from '../hooks/useViolationText';
import AppealSentBy from './AppealSentBy';

// Foundation leaves only padding-y-small between items, which stacks the events tighter than the design.
const timelineItemSpacing = '[&:not(:last-child)>div:last-child]:padding-bottom-medium';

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
      <Card variant='Emphasis' density='Default'>
        <Timeline className='margin-none'>
          {violation.appeals.map((appeal, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- appeals have no id, and two can share a timestamp
            <Fragment key={index}>
              {appeal.state !== 'requested' && (
                <TimelineItem
                  title={translateWithNamespace(
                    TranslationNamespace.AppealsPortal,
                    appeal.state === 'denied' ? 'Label.AppealDenied' : 'Label.AppealAccepted',
                  )}
                  description={
                    appeal.state === 'denied'
                      ? translateWithNamespace(
                          TranslationNamespace.SafetyControls,
                          'Description.AppealDeniedForIssue',
                          { issueType: getLabel(violation) },
                        )
                      : undefined
                  }
                  icon='icon-filled-circle-check'
                  className={timelineItemSpacing}>
                  {appeal.decidedAt && (
                    <span className='content-muted text-body-small'>
                      {formatDate(appeal.decidedAt)}
                    </span>
                  )}
                </TimelineItem>
              )}
              <TimelineItem
                title={translateWithNamespace(
                  TranslationNamespace.AppealsPortal,
                  'Label.AppealRequested',
                )}
                description={translateWithNamespace(
                  TranslationNamespace.SafetyControls,
                  'Description.AppealReceived',
                )}
                icon='icon-filled-circle-check'
                className={timelineItemSpacing}>
                <div className='flex flex-col gap-large'>
                  <div className='flex wrap gap-x-xsmall content-muted text-body-small'>
                    {appeal.submitterUserId !== undefined && (
                      <AppealSentBy userId={appeal.submitterUserId} />
                    )}
                    <span>{formatDate(appeal.createdAt)}</span>
                  </div>
                  {appeal.message && (
                    <div className='flex flex-col gap-small'>
                      <span className='content-emphasis text-title-small'>
                        {translateWithNamespace(
                          TranslationNamespace.SafetyControls,
                          'Label.CommentReceived',
                        )}
                      </span>
                      <p className='content-default text-body-small margin-none padding-small bg-shift-100 stroke-standard stroke-default radius-medium [white-space:pre-line]'>
                        {appeal.message}
                      </p>
                    </div>
                  )}
                </div>
              </TimelineItem>
            </Fragment>
          ))}
        </Timeline>
      </Card>
    </section>
  );
};

export default ViolationActivity;
