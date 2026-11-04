import type { FC } from 'react';
import { useEffect } from 'react';
import { StatusCodes } from '@rbx/core';
import { Card } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { useUniverseDetailsQuery } from '@modules/ip/license-manager/agreements/hooks/useUniverseDetailsQuery';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage, PageNotFound } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import useGameViolationDetails from '../hooks/useGameViolationDetails';
import useGameViolations from '../hooks/useGameViolations';
import useSeenViolations, { getLatestActivityAt } from '../hooks/useSeenViolations';
import useViolationText from '../hooks/useViolationText';
import ViolationActivity from './ViolationActivity';
import ViolationAppealSection from './ViolationAppealSection';

type ViolationDetailsProps = {
  universeId: number;
  violationId: string;
};

const ViolationDetails: FC<ViolationDetailsProps> = ({ universeId, violationId }) => {
  const { ready, translateWithNamespace } = useTranslation();
  const { getLabel, getReviewedAt } = useViolationText();
  const violationsQuery = useGameViolations(universeId);
  const detailsQuery = useGameViolationDetails(universeId, violationId);
  const gameQuery = useUniverseDetailsQuery(universeId);
  const violation = violationsQuery.data?.items?.find(({ id }) => id === violationId);
  useBreadcrumbRegistration(
    BreadcrumbItemType.GameViolation,
    ready && violation ? getLabel(violation) : undefined,
  );
  const { markViolationSeen } = useSeenViolations();
  useEffect(() => {
    if (detailsQuery.data) {
      markViolationSeen(violationId, getLatestActivityAt(detailsQuery.data));
    }
  }, [detailsQuery.data, markViolationSeen, violationId]);

  if (violationsQuery.isPending || gameQuery.isPending || !ready) {
    return <PageLoading />;
  }
  if (violationsQuery.isError) {
    if (getResponseFromError(violationsQuery.error)?.status === StatusCodes.FORBIDDEN) {
      return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
    }
    return <LoadError onReload={violationsQuery.refetch} />;
  }
  if (gameQuery.isError) {
    return <LoadError onReload={gameQuery.refetch} />;
  }
  if (!violation) {
    return <PageNotFound />;
  }
  const moderatorNote = detailsQuery.data?.moderatorNote;
  const fields = [
    {
      label: translateWithNamespace(TranslationNamespace.AppealsPortal, 'Label.Reason'),
      value: getLabel(violation),
    },
    ...(moderatorNote
      ? [
          {
            label: translateWithNamespace(TranslationNamespace.NotApproved, 'Label.ModeratorNote'),
            value: moderatorNote,
          },
        ]
      : []),
    {
      label: translateWithNamespace(TranslationNamespace.AppealsPortal, 'Label.PlaceId'),
      value: gameQuery.data.rootPlaceId,
    },
    {
      label: translateWithNamespace(TranslationNamespace.DashboardModeration, 'Label.ReviewDate'),
      value: getReviewedAt(violation),
    },
  ];
  return (
    <div className='flex flex-col gap-xlarge max-width-[700px] [overflow-wrap:anywhere]'>
      <div className='flex flex-col gap-xsmall'>
        <h1 className='content-emphasis text-heading-large margin-none'>
          {translateWithNamespace(TranslationNamespace.DashboardModeration, 'Heading.GameHasIssue')}
        </h1>
        <p className='content-default text-body-medium margin-none'>{gameQuery.data.name}</p>
      </div>
      <ViolationActivity universeId={universeId} violationId={violationId} />
      <ViolationAppealSection universeId={universeId} violationId={violationId} />
      <section className='flex flex-col gap-medium'>
        <h2 className='content-emphasis text-heading-small margin-none'>
          {translateWithNamespace(
            TranslationNamespace.DashboardModeration,
            'Label.ContentReviewed',
          )}
        </h2>
        <Card variant='Emphasis' density='Compact'>
          <dl className='flex flex-col gap-small margin-none'>
            {fields.map(({ label, value }) => (
              <div key={label}>
                <dt className='content-emphasis text-title-medium'>{label}</dt>
                <dd className='content-default text-body-medium margin-none [white-space:pre-line]'>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </section>
    </div>
  );
};

export default withTranslation(ViolationDetails, [
  TranslationNamespace.DashboardModeration,
  TranslationNamespace.SafetyControls,
  TranslationNamespace.AppealsPortal,
  TranslationNamespace.NotApproved,
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
]);
