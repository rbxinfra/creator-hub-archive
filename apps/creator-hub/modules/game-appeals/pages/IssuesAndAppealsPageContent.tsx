import { Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getSupportFormUrl } from '@modules/miscellaneous/urls/www';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import GameViolationsList from '../components/GameViolationsList';

const IssuesAndAppealsPageContent = withTranslation(() => {
  const { ready, translateWithNamespace, translateWithNamespaceHTML } = useTranslation();
  const { isFetched, params } = useIXPParameters(IXPLayers.CreatorHubGameAppeals);
  const { gameDetails, isLoadingGame } = useCurrentGame();
  // games-api gives restricted games an ID of 0, so the ID comes from the route.
  const { universeId, isLoading: isLoadingUniverseId } = useUniverseId();

  if (!isFetched || !ready || isLoadingGame || isLoadingUniverseId) {
    return <PageLoading />;
  }
  if (
    !params.gameAppealsEnabled ||
    gameDetails?.creator?.type !== 'Group' ||
    universeId === undefined
  ) {
    return <PageNotFound />;
  }
  return (
    <div className='flex flex-col gap-xlarge'>
      <div className='flex flex-col gap-xsmall'>
        <h1 className='content-emphasis text-heading-large margin-none'>
          {translateWithNamespace(TranslationNamespace.Navigation, 'Heading.IssuesAndAppeals')}
        </h1>
        <p className='content-default text-body-medium margin-none'>
          {translateWithNamespaceHTML(
            TranslationNamespace.SafetyControls,
            'Description.IssuesSupportLink',
            [
              {
                opening: 'linkStart',
                closing: 'linkEnd',
                content: (chunks) => (
                  <Link
                    href={getSupportFormUrl()}
                    variant='Inline'
                    underline='always'
                    isExternal={false}>
                    {chunks}
                  </Link>
                ),
              },
            ],
          )}
        </p>
      </div>
      <GameViolationsList universeId={universeId} />
    </div>
  );
}, [TranslationNamespace.SafetyControls, TranslationNamespace.Navigation]);

export default IssuesAndAppealsPageContent;
