import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import PageLoading from '@modules/miscellaneous/components/PageLoading';

/** Legacy Data Stores links now point to the analytics route. */
const DataStoresRedirect: NextLayoutPage = () => {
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
      pathname: `/dashboard/creations/experiences/${id}/analytics/data-stores`,
      query,
      hash: router.asPath.split('#')[1],
    });
  }, [router]);

  return <PageLoading />;
};

DataStoresRedirect.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default DataStoresRedirect;
