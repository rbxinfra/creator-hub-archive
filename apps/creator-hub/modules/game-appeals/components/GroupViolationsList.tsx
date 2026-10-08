import { type FC, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { SearchCreatorType, SearchSortParameter, SortOrder } from '@rbx/client-universes-api/v1';
import { Icon, IconButton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { EmptyState, PageLoading } from '@modules/miscellaneous/components';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useSearchUniverses from '@modules/react-query/universes/useSearchUniverses';
import useGamesViolations from '../hooks/useGamesViolations';
import useViolationText from '../hooks/useViolationText';

const GAMES_PER_PAGE = 10;

type GroupViolationsListProps = {
  groupId: number;
};

/** Lists violations on one page of the group's games, newest first. */
const GroupViolationsList: FC<GroupViolationsListProps> = ({ groupId }) => {
  const { ready, translateWithNamespace } = useTranslation();
  const { getLabel, getReviewedAt } = useViolationText();
  const [pageIndex, setPageIndex] = useState(0);
  const gamesQuery = useSearchUniverses({
    creatorType: SearchCreatorType.Group,
    creatorTargetId: groupId,
    isArchived: false,
    sortOrder: SortOrder.Desc,
    sortParam: SearchSortParameter.LastUpdated,
    pageSize: GAMES_PER_PAGE,
    pageIndex,
  });
  const games = useMemo(
    () =>
      (gamesQuery.data?.data ?? []).flatMap(({ id, name }) =>
        id === undefined ? [] : [{ id, name: name ?? '' }],
      ),
    [gamesQuery.data],
  );
  const violationsQuery = useGamesViolations(games);

  if (gamesQuery.isPending || violationsQuery.isPending || !ready) {
    return <PageLoading />;
  }
  if (gamesQuery.isError) {
    return <LoadError onReload={gamesQuery.refetch} />;
  }
  if (violationsQuery.isError) {
    return <LoadError onReload={violationsQuery.refetch} />;
  }
  const { violations } = violationsQuery;
  const hasNextPage = Boolean(gamesQuery.data.nextResultIndex);
  return (
    <section className='flex flex-col gap-medium'>
      {violations.length === 0 ? (
        // A later page of games can still have issues.
        !hasNextPage && (
          <EmptyState
            size='small'
            title={translateWithNamespace(
              TranslationNamespace.SafetyControls,
              'Title.IssuesEmptyState',
            )}
          />
        )
      ) : (
        <ul className='margin-none padding-none [list-style:none] stroke-standard stroke-default radius-large [&>*+*]:[border-top:var(--stroke-standard)_solid_var(--color-stroke-default)]'>
          {violations.map((violation) => (
            <li key={violation.id}>
              <NextLink
                href={`/dashboard/issues-and-appeals/${violation.game.id}/${encodeURIComponent(violation.id ?? '')}`}
                className='flex items-center gap-medium padding-medium no-underline content-default'>
                <span className='width-1000 shrink-0'>
                  <Thumbnail2d
                    type={ThumbnailTypes.gameIcon}
                    targetId={violation.game.id}
                    alt=''
                    containerClass='block radius-medium'
                  />
                </span>
                <span className='flex flex-col gap-xsmall fill min-width-0 [overflow-wrap:anywhere]'>
                  <span className='text-title-medium content-emphasis'>{getLabel(violation)}</span>
                  <span className='text-body-medium'>{violation.game.name}</span>
                  <span className='text-body-small content-muted'>{getReviewedAt(violation)}</span>
                </span>
                <Icon name='icon-regular-chevron-large-right' size='Medium' aria-hidden='true' />
              </NextLink>
            </li>
          ))}
        </ul>
      )}
      <div className='flex items-center justify-center gap-medium'>
        <IconButton
          variant='Utility'
          size='XSmall'
          icon='icon-regular-chevron-large-left'
          ariaLabel={translateWithNamespace(
            TranslationNamespace.CommonUIControls,
            'Label.Previous',
          )}
          isDisabled={pageIndex === 0}
          onClick={() => setPageIndex((page) => page - 1)}
        />
        <span className='text-body-medium content-emphasis'>{pageIndex + 1}</span>
        <IconButton
          variant='Utility'
          size='XSmall'
          icon='icon-regular-chevron-large-right'
          ariaLabel={translateWithNamespace(TranslationNamespace.CommonUIControls, 'Label.Next')}
          isDisabled={!hasNextPage}
          onClick={() => setPageIndex((page) => page + 1)}
        />
      </div>
    </section>
  );
};

export default withTranslation(GroupViolationsList, [
  TranslationNamespace.SafetyControls,
  TranslationNamespace.NotApproved,
  TranslationNamespace.CommonUIControls,
]);
