import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import PageLoading from '@modules/miscellaneous/components/PageLoading';

/** Legacy Custom Events links now point to Explore. */
const CustomEventsRedirect: NextLayoutPage = () => {
  const router = useRouter();

  useEffect(() => {
    if (!router.isReady) {
      return;
    }

    const { id, ...query } = router.query;
    if (typeof id !== 'string') {
      return;
    }

    void router.replace({
      pathname: `/dashboard/creations/experiences/${id}/analytics/explore`,
      query,
      hash: router.asPath.split('#')[1],
    });
  }, [router]);

  return <PageLoading />;
};

CustomEventsRedirect.loggerConfig = { rosId: RosTeams.Analytics };

export default CustomEventsRedirect;
