import type { NextLayoutPage } from 'next';
import { CreationsSection } from '@modules/creations/common/utils/creationsSectionRoutes';
import CreationsSectionPage, {
  getCreationsPageLayout,
} from '@modules/creations/home/components/CreationsSectionPage';

const CreationsMoments: NextLayoutPage = () => (
  <CreationsSectionPage creationsSection={CreationsSection.Moments} />
);

CreationsMoments.getPageLayout = getCreationsPageLayout;
CreationsMoments.loggerConfig = { rosId: RosTeams.ConnectionSharing };

export default CreationsMoments;
