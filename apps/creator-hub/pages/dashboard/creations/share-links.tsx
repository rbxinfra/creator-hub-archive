import type { NextLayoutPage } from 'next';
import { CreationsSection } from '@modules/creations/common/utils/creationsSectionRoutes';
import CreationsSectionPage, {
  getCreationsPageLayout,
} from '@modules/creations/home/components/CreationsSectionPage';

const CreationsShareLinks: NextLayoutPage = () => (
  <CreationsSectionPage creationsSection={CreationsSection.ShareLinks} />
);

CreationsShareLinks.getPageLayout = getCreationsPageLayout;
CreationsShareLinks.loggerConfig = { rosId: RosTeams.GameOperations };

export default CreationsShareLinks;
