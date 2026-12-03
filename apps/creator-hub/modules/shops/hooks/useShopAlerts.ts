import { useMemo } from 'react';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type { FeedbackAlertGroupItem } from '@modules/monetization-shared/feedback-alert-group/FeedbackAlertGroup';
import { useGetCreatorShopConfig } from '../queries/useGetCreatorShopConfig';
import type { PersonalizedShopsTab } from '../types';

type UseShopAlertsParams = {
  universeId: number;
  shopId: number;
  tab: PersonalizedShopsTab;
};

const EXTERNAL_ELIGIBILITY_WARNING_TABS: ReadonlySet<PersonalizedShopsTab> = new Set([
  'overview',
  'item-catalog',
]);

/**
 * Determines which Personalized Shop alerts to show on a given tab.
 */
export function useShopAlerts({ universeId, shopId, tab }: UseShopAlertsParams) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PersonalizedShop);

  const { data: hasExternallyIneligibleShopItems = false } = useGetCreatorShopConfig(shopId, {
    select: (data) => data.outOfExperienceSummary.externalEligibility === 'Ineligible',
  });

  const warnings = useMemo(() => {
    const items: FeedbackAlertGroupItem[] = [];

    if (hasExternallyIneligibleShopItems && EXTERNAL_ELIGIBILITY_WARNING_TABS.has(tab)) {
      items.push({
        title: translate('Heading.ExternalEligibilityWarning'),
        description: translate('Description.ExternalEligibilityWarning'),
        actionProps: {
          as: 'a',
          href: dashboard.getDeveloperProductPurchasesBlockedUrl(universeId),
          children: translate('Action.ViewExternalEligibilityReport'),
        },
      });
    }

    return items;
  }, [hasExternallyIneligibleShopItems, tab, translate, universeId]);

  return { warnings };
}
