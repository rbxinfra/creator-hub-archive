import type { NextLayoutPage } from 'next';
import { CreationsSection } from '@modules/creations/common/utils/creationsSectionRoutes';
import CreationsSectionPage, {
  getCreationsPageLayout,
} from '@modules/creations/home/components/CreationsSectionPage';

const CreationsDevelopmentItems: NextLayoutPage = () => (
  <CreationsSectionPage creationsSection={CreationsSection.DevelopmentItems} />
);

CreationsDevelopmentItems.getPageLayout = getCreationsPageLayout;
CreationsDevelopmentItems.loggerConfig = { rosId: RosTeams.Publishing };

export default CreationsDevelopmentItems;
