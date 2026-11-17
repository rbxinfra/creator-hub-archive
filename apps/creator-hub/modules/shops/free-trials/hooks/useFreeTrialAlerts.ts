import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import type { FeedbackAlertGroupItem } from '@modules/monetization-shared/feedback-alert-group/FeedbackAlertGroup';
import { useGetShopFeaturesByUniverse } from '../../queries/useGetShopFeaturesByUniverse';

// TODO: point to free trials docs once published
const SESSION_OWNERSHIP_LEARN_MORE_HREF = docs.getPersonalizedShopsMonetizationUrl();

/**
 * Determines which alerts to show on the Free trials tab.
 */
export function useFreeTrialAlerts({ universeId }: { universeId: number }) {
  const { translateWithNamespace } = useTranslation();

  const { data: isGamePassSessionUnchecked = false } = useGetShopFeaturesByUniverse(universeId, {
    select: (data) => data.isGamePassSessionUnchecked ?? false,
  });

  const warnings = useMemo(() => {
    const items: FeedbackAlertGroupItem[] = [];

    if (isGamePassSessionUnchecked) {
      items.push({
        title: translateWithNamespace(
          TranslationNamespace.ProductTrials,
          'Heading.GamePassSessionUncheckedWarning',
        ),
        description: translateWithNamespace(
          TranslationNamespace.ProductTrials,
          'Description.GamePassSessionUncheckedWarning',
        ),
        actionProps: {
          as: 'a',
          href: SESSION_OWNERSHIP_LEARN_MORE_HREF,
          target: '_blank',
          children: translateWithNamespace(
            TranslationNamespace.PersonalizedShop,
            'Action.LearnMore',
          ),
        },
      });
    }

    return items;
  }, [isGamePassSessionUnchecked, translateWithNamespace]);

  return { warnings };
}
