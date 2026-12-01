import type { FC } from 'react';
import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { StatusCodes } from '@rbx/core';
import { buildTitle, HubMeta } from '@rbx/creator-hub-history';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import ErrorPage from '@modules/miscellaneous/error/components/ErrorPage';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import PlayerRouting from '../components/PlayerRouting/PlayerRouting';
import { PlayerRoutingAnalyticsLoading } from '../components/PlayerRouting/PlayerRoutingAnalyticsFallback';
import usePlayerRoutingNewBadge from '../hooks/usePlayerRoutingNewBadge';

// Keeps Highcharts out of the other Places tabs until these charts render.
const PlayerRoutingAnalyticsContainer = dynamic(() => import('./PlayerRoutingAnalyticsContainer'), {
  ssr: false,
  loading: ({ error, retry }) => <PlayerRoutingAnalyticsLoading error={error} retry={retry} />,
});

const PlayerRoutingContainer: FC = () => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { canConfigure, gameDetails, isLoadingGame, refreshGameDetails } = useCurrentGame();
  const { dismiss: dismissNewBadge } = usePlayerRoutingNewBadge();

  useEffect(() => {
    dismissNewBadge();
  }, [dismissNewBadge]);

  if (isLoadingGame) {
    return (
      <div className='flex justify-center padding-y-xxlarge'>
        <ProgressCircle
          variant='Indeterminate'
          ariaLabel={translate(translationKey('Label.Loading', TranslationNamespace.Creations))}
        />
      </div>
    );
  }

  if (canConfigure === false) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  if (!gameDetails?.id || !gameDetails.rootPlaceId) {
    return (
      <FailureView
        title={translate(translationKey('Heading.FailedToLoadPage', TranslationNamespace.Error))}
        message={translate(translationKey('Message.FailedToLoadPage', TranslationNamespace.Error))}
        buttonText={translate(
          translationKey('Action.FailedToLoadPage', TranslationNamespace.Error),
        )}
        onReload={refreshGameDetails}
      />
    );
  }

  return (
    <>
      <HubMeta
        hubOnly
        title={buildTitle(
          tPendingTranslation(
            'Player Routing',
            'Tab on the Places page where creators choose which place each player starts in',
            translationKey('Heading.PlayerRouting', TranslationNamespace.Matchmaking),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          ),
        )}
      />
      <PlayerRouting
        universeId={gameDetails.id}
        rootPlaceId={gameDetails.rootPlaceId}
        experienceName={gameDetails.name ?? ''}
        analytics={<PlayerRoutingAnalyticsContainer />}
      />
    </>
  );
};

export default withTranslation(PlayerRoutingContainer, [
  TranslationNamespace.Matchmaking,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.Creations,
]);
