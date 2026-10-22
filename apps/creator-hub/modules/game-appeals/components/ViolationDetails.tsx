import type { FC } from 'react';
import { StatusCodes } from '@rbx/core';
import { Card } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { useUniverseDetailsQuery } from '@modules/ip/license-manager/agreements/hooks/useUniverseDetailsQuery';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage, PageNotFound } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import useGameViolations from '../hooks/useGameViolations';
import useViolationText from '../hooks/useViolationText';
import ViolationAppealSection from './ViolationAppealSection';

type ViolationDetailsProps = {
  universeId: number;
  violationId: string;
};

const ViolationDetails: FC<ViolationDetailsProps> = ({ universeId, violationId }) => {
  const { ready, translateWithNamespace } = useTranslation();
  const { getLabel, getReviewedAt } = useViolationText();
  const violationsQuery = useGameViolations(universeId);
  const gameQuery = useUniverseDetailsQuery(universeId);
  const violation = violationsQuery.data?.items?.find(({ id }) => id === violationId);
  useBreadcrumbRegistration(
    BreadcrumbItemType.GameViolation,
    ready && violation ? getLabel(violation) : undefined,
  );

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
  const fields = [
    {
      label: translateWithNamespace(TranslationNamespace.AppealsPortal, 'Label.Type.Game'),
      value: (
        <>
          <span className='inline-block width-500 [vertical-align:middle] [margin-right:var(--gap-xsmall)]'>
            <Thumbnail2d
              type={ThumbnailTypes.gameIcon}
              targetId={universeId}
              alt=''
              containerClass='block radius-small'
            />
          </span>
          {gameQuery.data.name}
        </>
      ),
    },
    {
      label: translateWithNamespace(TranslationNamespace.AppealsPortal, 'Label.PlaceId'),
      value: gameQuery.data.rootPlaceId,
    },
    {
      label: translateWithNamespace(TranslationNamespace.SafetyControls, 'Label.FirstReview'),
      value: getReviewedAt(violation),
    },
  ];
  return (
    <div className='flex flex-col gap-xlarge large:flex-row large:items-start [overflow-wrap:anywhere]'>
      <div className='flex flex-col gap-xlarge fill min-width-0'>
        <div className='flex flex-col gap-xsmall'>
          <h1 className='content-emphasis text-heading-large margin-none'>
            {translateWithNamespace(
              TranslationNamespace.DashboardModeration,
              'Heading.GameHasIssue',
            )}
          </h1>
          <p className='content-default text-body-medium margin-none'>{gameQuery.data.name}</p>
        </div>
        <section className='flex flex-col gap-medium'>
          <h2 className='content-emphasis text-heading-small margin-none'>
            {translateWithNamespace(TranslationNamespace.AppealsPortal, 'Label.Reason')}
          </h2>
          <Card variant='Emphasis' density='Compact'>
            <span className='content-emphasis text-title-medium'>{getLabel(violation)}</span>
          </Card>
        </section>
        <ViolationAppealSection universeId={universeId} violationId={violationId} />
      </div>
      <Card
        density='Compact'
        title={translateWithNamespace(
          TranslationNamespace.SafetyControls,
          'Heading.IncidentDetails',
        )}
        className='shrink-0 large:width-[360px]'>
        <dl className='margin-none [&>*]:[border-top:var(--stroke-standard)_solid_var(--color-stroke-default)]'>
          {fields.map(({ label, value }) => (
            <div
              key={label}
              className='flex items-center justify-between gap-medium min-height-1400'>
              <dt className='content-muted text-body-medium shrink-0'>{label}</dt>
              <dd className='content-emphasis text-title-medium text-align-x-end margin-none min-width-0'>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
};

export default withTranslation(ViolationDetails, [
  TranslationNamespace.DashboardModeration,
  TranslationNamespace.SafetyControls,
  TranslationNamespace.AppealsPortal,
  TranslationNamespace.NotApproved,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
]);
