import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type { FeedbackAlertGroupItem } from '@modules/monetization-shared/feedback-alert-group/FeedbackAlertGroup';

type Props = {
  universeId: number;
  isInActivePriceOptimizationExperiment: boolean;
};

/**
 * Alerts to show on an item's configure page while it's in a price optimization experiment.
 * Requires the ConfigureItem and Creations namespaces.
 */
export function usePriceOptimizationAlerts({
  universeId,
  isInActivePriceOptimizationExperiment,
}: Props) {
  const { translateWithNamespace } = useTranslation();

  const warnings = useMemo(() => {
    const items: FeedbackAlertGroupItem[] = [];

    if (isInActivePriceOptimizationExperiment) {
      items.push({
        title: translateWithNamespace(
          TranslationNamespace.ConfigureItem,
          'Heading.DisallowPriceChangeInExperimentBanner',
        ),
        description: translateWithNamespace(
          TranslationNamespace.ConfigureItem,
          'Message.DisallowPriceChangeInExperimentBanner',
        ),
        actionProps: {
          as: 'a',
          href: dashboard.getManagedPricingUrl(universeId, 'pricing-activity'),
          children: translateWithNamespace(TranslationNamespace.Creations, 'Action.ViewDetails'),
        },
      });
    }

    return items;
  }, [isInActivePriceOptimizationExperiment, translateWithNamespace, universeId]);

  return { warnings };
}
