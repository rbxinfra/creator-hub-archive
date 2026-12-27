import { useCallback, useState } from 'react';
import { Divider, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../components/AccountProvider';
import { SearchSource } from '../rights/components/matches/SearchEnums';
import { UnifiedMatchesSelectionProvider } from './selection/UnifiedMatchesSelectionProvider';
import UnifiedExperienceMatchesTab from './UnifiedExperienceMatchesTab';
import UnifiedGamesMatchesTab from './UnifiedGamesMatchesTab';
import UnifiedMatchesItemSearchTab from './UnifiedMatchesItemSearchTab';
import {
  getUnifiedMatchesTab,
  UNIFIED_MATCHES_TABS,
  UnifiedMatchesTab,
} from './UnifiedMatchesTabs';

const UNIFIED_MATCHES_QUERY_PARAM_KEYS = ['tab'] as const;

const UnifiedMatchesContainer = () => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { account, features } = useCurrentAccountContext();
  const [queryParams, setQueryParams] = useQueryParams(UNIFIED_MATCHES_QUERY_PARAM_KEYS);
  const [isWorkflowActive, setIsWorkflowActive] = useState(false);
  const selectedTab = getUnifiedMatchesTab(queryParams.tab);
  const handleTabChange = useCallback(
    (value: string) => {
      setQueryParams({ tab: getUnifiedMatchesTab(value) });
    },
    [setQueryParams],
  );
  const renderGamesMatches = () => {
    // Experience Protection intentionally takes precedence when this account owns top experiences.
    if (features?.enableTopExperienceMatch) {
      return <UnifiedExperienceMatchesTab onWorkflowActiveChange={setIsWorkflowActive} />;
    }
    return <UnifiedGamesMatchesTab onWorkflowActiveChange={setIsWorkflowActive} />;
  };

  return (
    <>
      {!isWorkflowActive ? (
        <p className='content-muted text-body-large margin-bottom-small'>
          {features?.enableClaimsAndDisputes
            ? tPendingTranslation(
                'Review matches that may use content from your IP Library. Check each one before you send a license offer or submit a claim.',
                'Description of the Matches page for accounts that can submit claims.',
                translationKey(
                  'Description.UnifiedMatchesClaims',
                  TranslationNamespace.AgreementsManager,
                ),
              )
            : tPendingTranslation(
                'Review matches that may use content from your IP Library. Check each one before you send a license offer or submit a removal request.',
                'Description of the Matches page for accounts that can submit removal requests.',
                translationKey(
                  'Description.UnifiedMatchesRemovalRequests',
                  TranslationNamespace.AgreementsManager,
                ),
              )}
        </p>
      ) : null}
      <Tabs
        value={selectedTab}
        onValueChange={handleTabChange}
        fitBehavior='Fit'
        size='Medium'
        variant='Inlined'>
        {!isWorkflowActive ? (
          <>
            <TabsList aria-label={translate('Label.Matches')}>
              {UNIFIED_MATCHES_TABS.map(({ value, translationKey: tabTranslationKey }) => (
                <TabsTrigger className='padding-x-medium' key={value} value={value}>
                  {value === UnifiedMatchesTab.Games
                    ? tPendingTranslation(
                        'Games',
                        'Header text for Games / experiences / universes',
                        translationKey('Heading.Games', TranslationNamespace.AgreementsManager),
                      )
                    : translate(tabTranslationKey)}
                </TabsTrigger>
              ))}
            </TabsList>
            <Divider />
          </>
        ) : null}
        {UNIFIED_MATCHES_TABS.map(({ value }) => (
          <TabsContent
            forceMount
            key={value}
            value={value}
            className={value === selectedTab ? undefined : 'hidden'}>
            <UnifiedMatchesSelectionProvider key={`${account?.id ?? 'no-account'}:${value}`}>
              {value === UnifiedMatchesTab.Games && value === selectedTab && (
                <span className='[display:contents]'>{renderGamesMatches()}</span>
              )}
              {value === UnifiedMatchesTab.Avatar && (
                <UnifiedMatchesItemSearchTab
                  source={SearchSource.Avatar}
                  isActive={value === selectedTab}
                  onWorkflowActiveChange={setIsWorkflowActive}
                />
              )}
              {value === UnifiedMatchesTab.Development && (
                <UnifiedMatchesItemSearchTab
                  source={SearchSource.Development}
                  isActive={value === selectedTab}
                  onWorkflowActiveChange={setIsWorkflowActive}
                />
              )}
            </UnifiedMatchesSelectionProvider>
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
};

export default withTranslation(UnifiedMatchesContainer, [
  TranslationNamespace.RightsPortal,
  TranslationNamespace.AgreementsManager,
]);
