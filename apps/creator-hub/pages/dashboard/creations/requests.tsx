import type { NextLayoutPage } from 'next';
import { CreationsSection } from '@modules/creations/common/utils/creationsSectionRoutes';
import CreationsSectionPage, {
  getCreationsPageLayout,
} from '@modules/creations/home/components/CreationsSectionPage';

const CreationsRequests: NextLayoutPage = () => (
  <CreationsSectionPage creationsSection={CreationsSection.Requests} />
);

CreationsRequests.getPageLayout = getCreationsPageLayout;
CreationsRequests.loggerConfig = { rosId: RosTeams.CreatorMarketplace };

export default CreationsRequests;
