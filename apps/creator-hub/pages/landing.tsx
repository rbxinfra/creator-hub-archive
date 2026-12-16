import type { NextLayoutPage } from 'next';
import Head from 'next/head';
import { UIThemeProvider } from '@rbx/ui';
import LandingV2 from '@modules/landing/landing/components/LandingV2';
import { backDropPath } from '@modules/landing/sections/constants/assetConstants';

const Landing: NextLayoutPage = () => {
  return (
    <>
      {/* BasicLayout wraps the page body in NoSSR, so the hero <img> only exists after
          hydration. The preload has to sit here, above that boundary, to reach the static
          HTML where the preload scanner can start the LCP image before the page bundle runs. */}
      <Head>
        <link rel='preload' as='image' type='image/webp' href={backDropPath} fetchPriority='high' />
      </Head>
      <UIThemeProvider theme='dark'>
        <LandingV2 />
      </UIThemeProvider>
    </>
  );
};

Landing.loggerConfig = { rosId: RosTeams.CreatorHubPlatform };
export default Landing;
