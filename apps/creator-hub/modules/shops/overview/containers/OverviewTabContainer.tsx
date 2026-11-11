import { UniverseAnalyticsTabLayoutProviders } from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsTabLayout';
import ItemMonetizationClientProvider from '@modules/experience-monetization/context/ItemMonetizationClientProvider';
import FeedbackAlertGroup from '@modules/monetization-shared/feedback-alert-group/FeedbackAlertGroup';
import { useShopAlerts } from '../../hooks/useShopAlerts';
import GlobalIconToggle from '../components/GlobalIconToggle';
import ShopsAnalyticsContainer from './ShopsAnalyticsContainer';

type Props = {
  universeId: number;
  shopId: number;
};

function OverviewTabContainer({ universeId, shopId }: Props) {
  const { warnings } = useShopAlerts({ universeId, shopId, tab: 'overview' });

  return (
    <div className='flex flex-col gap-xlarge'>
      <FeedbackAlertGroup severity='Warning' items={warnings} />

      <GlobalIconToggle universeId={universeId} />

      <UniverseAnalyticsTabLayoutProviders>
        <ItemMonetizationClientProvider>
          <ShopsAnalyticsContainer universeId={universeId} />
        </ItemMonetizationClientProvider>
      </UniverseAnalyticsTabLayoutProviders>
    </div>
  );
}

export default OverviewTabContainer;
