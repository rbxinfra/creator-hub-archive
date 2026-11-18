import { useMemo } from 'react';
import { useTranslationWithNamespace } from '@rbx/intl';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import type { FeedbackAlertGroupItem } from '@modules/monetization-shared/feedback-alert-group/FeedbackAlertGroup';
import { useGetShopFeaturesByUniverse } from '../../queries/useGetShopFeaturesByUniverse';

const SESSION_OWNERSHIP_VIEW_DETAILS_HREF = `${docs.getPassesMonetizationUrl()}#update-your-code-for-free-trials`;

export const FREE_TRIAL_ALERT_IMPRESSION_EVENT = 'analytics/alert/FreeTrialAlertImpression';
export const FREE_TRIAL_ALERT_CLICK_EVENT = 'analytics/alert/FreeTrialAlertClick';

/**
 * Determines which alerts to show on the Free trials tab.
 */
export function useFreeTrialAlerts({ universeId }: { universeId: number }) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);
  const { unifiedLogger } = useUnifiedLoggerProvider();

  const { data: isGamePassSessionUnchecked = false } = useGetShopFeaturesByUniverse(universeId, {
    select: (data) => data.isGamePassSessionUnchecked ?? false,
  });

  const warnings = useMemo(() => {
    const items: FeedbackAlertGroupItem[] = [];

    if (isGamePassSessionUnchecked) {
      const parameters = {
        universe_id: universeId.toString(),
        alert: 'gamePassSessionUnchecked',
      };

      items.push({
        title: translate('Heading.GamePassSessionUncheckedWarning'),
        description: translate('Description.GamePassSessionUncheckedWarning'),
        onImpression: () => {
          unifiedLogger.logImpressionEvent({
            eventName: FREE_TRIAL_ALERT_IMPRESSION_EVENT,
            parameters,
          });
        },
        actionProps: {
          as: 'a',
          href: SESSION_OWNERSHIP_VIEW_DETAILS_HREF,
          target: '_blank',
          onClick: () => {
            unifiedLogger.logClickEvent({
              eventName: FREE_TRIAL_ALERT_CLICK_EVENT,
              parameters: { ...parameters, action: 'viewDetails' },
            });
          },
          children: translate('Action.ViewDetails'),
        },
      });
    }

    return items;
  }, [isGamePassSessionUnchecked, translate, unifiedLogger, universeId]);

  return { warnings };
}
