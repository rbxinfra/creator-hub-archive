import type { ReactNode } from 'react';
import { useMemo } from 'react';
import AffiliateProgramProvider from '@modules/affiliate-program/providers/AffiliateProgramProvider';
import Authenticated from '@modules/authentication/Authenticated';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';
import CreationsIALeftNav from '../../common/components/CreationsIALeftNav';
import CreationsPageTitle from '../../common/components/CreationsPageTitle';
import CreatorContextResolutionContext from '../../common/contexts/CreatorContextResolutionContext';
import type { CreationsSection } from '../../common/utils/creationsSectionRoutes';
import CreationsMetadataContainer from '../containers/CreationsMetadataContainer';

const CreationsPageLayout = ({ children }: { children: ReactNode }) => {
  return (
    <CreatorHubLayout
      title={<CreationsPageTitle />}
      secondaryRail={<CreationsIALeftNav />}
      secondarySize='small'
      noBreadCrumbs>
      {children}
    </CreatorHubLayout>
  );
};

/** Shared by every Creations section page, so the layout persists when moving between sections. */
export const getCreationsPageLayout = (page: ReactNode) => (
  <CreationsPageLayout>{page}</CreationsPageLayout>
);

/** The body of a Creations section page. */
const CreationsSectionPage = ({ creationsSection }: { creationsSection: CreationsSection }) => {
  // Honors a `?groupId=<id>` or `?userId=<id>` deep link by switching the active creator, and strips the
  // param once it settles. Studio's publish settings link carries the creator this way. Mounted here
  // rather than in the toolbar because the toolbar does not render on every tab, and the page renders
  // straight away so the switch does not gate anything else loading.
  const { isResolving: isResolvingCreatorContext } = useSyncCreatorContextFromQuery();
  const creatorContextResolution = useMemo(
    () => ({ isResolving: isResolvingCreatorContext }),
    [isResolvingCreatorContext],
  );

  return (
    <Authenticated>
      <AffiliateProgramProvider>
        {/* Read by CreationsToolbar, which holds the publish settings modal shut until the switch
            lands. Opening earlier would show the previous creator's values and let Save write them
            as this creator's. */}
        <CreatorContextResolutionContext.Provider value={creatorContextResolution}>
          <CreationsMetadataContainer creationsSection={creationsSection} />
        </CreatorContextResolutionContext.Provider>
      </AffiliateProgramProvider>
    </Authenticated>
  );
};

export default CreationsSectionPage;
