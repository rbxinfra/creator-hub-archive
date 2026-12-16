'use memo';

import React, { useMemo, type PropsWithChildren } from 'react';
import { useAnalyticsHost } from '@rbx/creator-analytics/core';
import {
  AnalyticsSduiTemplateProvider,
  type AnalyticsTemplateSource,
} from '@rbx/creator-analytics/sdui';
import { Button } from '@rbx/foundation-ui';
import { CircularProgress } from '@rbx/ui';
import { fetchAnalyticsSduiTemplates } from '@modules/clients/analytics/analyticsSduiTemplates';
import { EmptyGrid } from '@modules/miscellaneous/components';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import UniverseSduiChartActions from '../components/RAQIV2/UniverseSduiChartActions';
import CreatorHubAnalyticsHostBridge from '../context/CreatorHubAnalyticsHostBridge';
import { UniverseResourceProvider } from '../context/resourceContexts/UniverseResourceProvider';
import useSduiAnalyticsUrlState from '../hooks/useSduiAnalyticsUrlState';
import useUniverseSduiAnnotationSources from '../hooks/useUniverseSduiAnnotationSources';
import AnalyticsEntityMapProviders from './AnalyticsEntityMapProviders';

const Loading = () => (
  <EmptyGrid>
    <CircularProgress />
  </EmptyGrid>
);

const LoadError = ({ onRetry }: { onRetry: () => void }) => {
  const { translate } = useAnalyticsHost();
  return (
    <div className='padding-x-xlarge padding-y-large width-full'>
      <EmptyStateBorder>
        <EmptyState
          title={translate({
            key: 'Message.RequestFailure',
            namespace: TranslationNamespace.Analytics,
          })}
          size='large'>
          <Button variant='Emphasis' size='Medium' onClick={onRetry}>
            {translate({
              key: 'EmptyState.Action.TryAgain',
              namespace: TranslationNamespace.Analytics,
            })}
          </Button>
        </EmptyState>
      </EmptyStateBorder>
    </div>
  );
};

export default function UniverseAnalyticsSduiProvider({ children }: PropsWithChildren) {
  const { gameDetails, isLoadingGame, refreshGameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;
  const urlState = useSduiAnalyticsUrlState();
  const annotationSources = useUniverseSduiAnnotationSources(gameDetails?.rootPlaceId);
  const templateSource = useMemo<AnalyticsTemplateSource>(
    () => ({
      displayLocation: 'Sandbox',
      fetchTemplates: fetchAnalyticsSduiTemplates,
      resource: { type: 'Universe', id: universeId ?? 0, isLoading: isLoadingGame },
      refreshResource: refreshGameDetails,
      Loading,
      LoadError,
    }),
    [universeId, isLoadingGame, refreshGameDetails],
  );

  // Don't send a default-range chart request before Next has populated the URL.
  if (!urlState) {
    return <Loading />;
  }

  return (
    <AnalyticsEntityMapProviders>
      <UniverseResourceProvider>
        <CreatorHubAnalyticsHostBridge
          mode='sdui'
          annotationSources={annotationSources}
          ChartActions={UniverseSduiChartActions}>
          <AnalyticsSduiTemplateProvider
            source={templateSource}
            urlState={urlState}
            defaultHidePageTitle>
            <div className='padding-top-small padding-bottom-xlarge width-full'>{children}</div>
          </AnalyticsSduiTemplateProvider>
        </CreatorHubAnalyticsHostBridge>
      </UniverseResourceProvider>
    </AnalyticsEntityMapProviders>
  );
}
