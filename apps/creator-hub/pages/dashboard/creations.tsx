import type { NextLayoutPage } from 'next';
import { CreationsSection } from '@modules/creations/common/utils/creationsSectionRoutes';
import CreationsSectionPage, {
  getCreationsPageLayout,
} from '@modules/creations/home/components/CreationsSectionPage';

const Creations: NextLayoutPage = () => (
  <CreationsSectionPage creationsSection={CreationsSection.Experiences} />
);

Creations.getPageLayout = getCreationsPageLayout;
Creations.loggerConfig = { rosId: RosTeams.CollaborativeTools, priority: 'P0' };

export default Creations;
