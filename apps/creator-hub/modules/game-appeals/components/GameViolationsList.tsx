import type { FC } from 'react';
import NextLink from 'next/link';
import { StatusCodes } from '@rbx/core';
import { Icon, StatusIndicator, VisuallyHidden } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { useUniverseDetailsQuery } from '@modules/ip/license-manager/agreements/hooks/useUniverseDetailsQuery';
import { EmptyState, PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import useGameViolations from '../hooks/useGameViolations';
import useLatestActivityTimes from '../hooks/useLatestActivityTimes';
import useSeenViolations from '../hooks/useSeenViolations';
import useViolationText from '../hooks/useViolationText';

type GameViolationsListProps = {
  universeId: number;
};

const GameViolationsList: FC<GameViolationsListProps> = ({ universeId }) => {
  const { ready, translateWithNamespace } = useTranslation();
  const { getLabel, getReviewedAt } = useViolationText();
  const violationsQuery = useGameViolations(universeId);
  const gameQuery = useUniverseDetailsQuery(universeId);
  const { hasUnseenActivity } = useSeenViolations();
  const latestActivityTimes = useLatestActivityTimes(
    universeId,
    (violationsQuery.data?.items ?? []).map((violation) => violation.id ?? ''),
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
  const violations = violationsQuery.data.items ?? [];
  if (violations.length === 0) {
    return (
      <EmptyState
        size='small'
        title={translateWithNamespace(
          TranslationNamespace.SafetyControls,
          'Title.IssuesEmptyState',
        )}
      />
    );
  }
  return (
    <ul className='margin-none padding-none [list-style:none] stroke-standard stroke-default radius-large [&>*+*]:[border-top:var(--stroke-standard)_solid_var(--color-stroke-default)]'>
      {violations.map((violation) => (
        <li key={violation.id}>
          <NextLink
            href={creatorHub.dashboard.getGameViolationUrl(universeId, violation.id ?? '')}
            className='flex items-center gap-medium padding-medium no-underline content-default'>
            <span className='width-1000 shrink-0'>
              <Thumbnail2d
                type={ThumbnailTypes.gameIcon}
                targetId={universeId}
                alt=''
                containerClass='block radius-medium'
              />
            </span>
            <span className='flex flex-col gap-xsmall fill min-width-0 [overflow-wrap:anywhere]'>
              <span className='text-title-medium content-emphasis'>{getLabel(violation)}</span>
              <span className='text-body-medium'>{gameQuery.data.name}</span>
              <span className='text-body-small content-muted'>{getReviewedAt(violation)}</span>
            </span>
            {hasUnseenActivity(violation.id ?? '', latestActivityTimes[violation.id ?? '']) && (
              <>
                <StatusIndicator aria-hidden='true' className='shrink-0' />
                <VisuallyHidden>
                  {translateWithNamespace(TranslationNamespace.Navigation, 'Label.New')}
                </VisuallyHidden>
              </>
            )}
            <Icon name='icon-regular-chevron-large-right' size='Medium' aria-hidden='true' />
          </NextLink>
        </li>
      ))}
    </ul>
  );
};

export default withTranslation(GameViolationsList, [
  TranslationNamespace.SafetyControls,
  TranslationNamespace.NotApproved,
  TranslationNamespace.Navigation,
]);
