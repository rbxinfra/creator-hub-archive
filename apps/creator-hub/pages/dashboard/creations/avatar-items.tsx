import type { NextLayoutPage } from 'next';
import { CreationsSection } from '@modules/creations/common/utils/creationsSectionRoutes';
import CreationsSectionPage, {
  getCreationsPageLayout,
} from '@modules/creations/home/components/CreationsSectionPage';

const CreationsAvatarItems: NextLayoutPage = () => (
  <CreationsSectionPage creationsSection={CreationsSection.AvatarItems} />
);

CreationsAvatarItems.getPageLayout = getCreationsPageLayout;
CreationsAvatarItems.loggerConfig = { rosId: RosTeams.AvatarMarketplace };

export default CreationsAvatarItems;
