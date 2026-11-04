import { useCallback } from 'react';
import { Divider, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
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
  const [queryParams, setQueryParams] = useQueryParams(UNIFIED_MATCHES_QUERY_PARAM_KEYS);
  const selectedTab = getUnifiedMatchesTab(queryParams.tab);
  const handleTabChange = useCallback(
    (value: string) => {
      setQueryParams({ tab: getUnifiedMatchesTab(value) });
    },
    [setQueryParams],
  );

  return (
    <Tabs
      value={selectedTab}
      onValueChange={handleTabChange}
      fitBehavior='Fit'
      size='Medium'
      variant='Inlined'>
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
      {UNIFIED_MATCHES_TABS.map(({ value }) => (
        <TabsContent forceMount key={value} value={value}>
          {null}
        </TabsContent>
      ))}
    </Tabs>
  );
};

export default withTranslation(UnifiedMatchesContainer, [
  TranslationNamespace.RightsPortal,
  TranslationNamespace.AgreementsManager,
]);
