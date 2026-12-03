import { ExperienceSubscriptionsClientProvider } from '@modules/experience-subscriptions/context/ExperienceSubscriptionsClientProvider';
import ItemAnalyticsPageContext from '../../context/ItemAnalyticsPageContext';
import SubscriptionsPageContent from './SubscriptionsPageContent';

const SubscriptionsPageContentContainer = ({ universeId }: { universeId: number }) => {
  return (
    <ItemAnalyticsPageContext>
      <ExperienceSubscriptionsClientProvider>
        <SubscriptionsPageContent universeId={universeId} />
      </ExperienceSubscriptionsClientProvider>
    </ItemAnalyticsPageContext>
  );
};

export default SubscriptionsPageContentContainer;
