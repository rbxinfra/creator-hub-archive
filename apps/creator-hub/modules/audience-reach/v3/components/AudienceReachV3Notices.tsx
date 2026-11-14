import type { FC, ReactElement, ReactNode } from 'react';
import type { TPublishingAudienceReachProps } from '@rbx/creator-publishing/Publishing';
import { Alert, type TAlertSeverity } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { SAFETY_POLICY_FORUM_URL } from '../../v1/components/RestrictedExperienceBanner';
import { PublishingPermissionsRoute } from '../../v1/constants/audienceReachConstants';
import { mapAudienceReachNotices } from '../utils/mapAudienceReachRequirements';

type TNoticeAlertProps = {
  severity: TAlertSeverity;
  heading: string;
  description: string;
  actionLabel?: string;
  actionLink?: ReactElement;
};

const NoticeBody: FC<{ heading: string; description: string }> = ({ heading, description }) => (
  <div className='min-width-0'>
    <span className='text-label-medium'>{heading}</span>
    <span>{heading.endsWith('.') ? ' ' : '. '}</span>
    <span>{description}</span>
  </div>
);

const NoticeAlert: FC<TNoticeAlertProps> = ({
  severity,
  heading,
  description,
  actionLabel,
  actionLink,
}) =>
  actionLabel && actionLink ? (
    <Alert
      variant='Feedback'
      severity={severity}
      hasCloseAffordance={false}
      primaryActionLabel={actionLabel}
      primaryActionLinkTarget={actionLink}>
      <NoticeBody heading={heading} description={description} />
    </Alert>
  ) : (
    <Alert variant='Feedback' severity={severity} hasCloseAffordance={false}>
      <NoticeBody heading={heading} description={description} />
    </Alert>
  );

/** Publishing-flow banners, rendered at the top of the status view. */
const AudienceReachV3Notices: FC<TPublishingAudienceReachProps> = ({ audienceReach }) => {
  const { translateWithNamespace } = useTranslation();

  if (!audienceReach) {
    return null;
  }

  const { reviewState, isRestricted, isDiscoveryBlocked, isPublishingTierAtRisk } =
    mapAudienceReachNotices(audienceReach);
  const namespace = TranslationNamespace.AudienceReach;

  const notices: ReactNode[] = [];
  // Success sits above warnings when more than one banner is showing.
  if (reviewState === 'ExpeditedComplete') {
    notices.push(
      <NoticeAlert
        key='review'
        severity='Success'
        heading={translateWithNamespace(namespace, 'Heading.V3.FinalReviewComplete')}
        description={translateWithNamespace(namespace, 'Description.V3.ExpeditedReviewComplete')}
      />,
    );
  } else if (reviewState !== undefined) {
    notices.push(
      <NoticeAlert
        key='review'
        severity='Success'
        heading={translateWithNamespace(namespace, 'Heading.V3.FinalReviewInProgress')}
        description={translateWithNamespace(namespace, 'Description.V3.FinalReviewInProgress')}
      />,
    );
  }
  // Restricted is shown on the status card; a not-discoverable warning on top would be noise.
  if (isDiscoveryBlocked && !isRestricted) {
    const viewDetails = translateWithNamespace(namespace, 'Action.ViewDetails');
    notices.push(
      <NoticeAlert
        key='discoveryBlocked'
        severity='Warning'
        heading={translateWithNamespace(namespace, 'Heading.NonDiscoverableExperience')}
        description={translateWithNamespace(namespace, 'Description.NonDiscoverableExperience')}
        actionLabel={viewDetails}
        actionLink={
          <a href={SAFETY_POLICY_FORUM_URL} target='_blank' rel='noopener noreferrer'>
            {viewDetails}
          </a>
        }
      />,
    );
  }
  if (isPublishingTierAtRisk) {
    const viewDetails = translateWithNamespace(namespace, 'Action.ViewDetails');
    notices.push(
      <NoticeAlert
        key='publishingTierAtRisk'
        severity='Warning'
        heading={translateWithNamespace(namespace, 'Heading.PublishingTierAtRisk')}
        description={translateWithNamespace(namespace, 'Description.PublishingTierAtRisk')}
        actionLabel={viewDetails}
        actionLink={<a href={PublishingPermissionsRoute}>{viewDetails}</a>}
      />,
    );
  }

  return notices.length > 0 ? <div className='flex flex-col gap-medium'>{notices}</div> : null;
};

export { AudienceReachV3Notices };
export default withTranslation(AudienceReachV3Notices, [TranslationNamespace.AudienceReach]);
