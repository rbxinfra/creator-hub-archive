import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useLookDetailQuery } from '@modules/clients/lookQueries';
import { getLookSalesData } from '../utils/lookUtils';
import LookDetailsContext from './LookDetailsContext';

const LookDetailsProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const router = useRouter();
  const rawId = router.query.id;
  const lookId = typeof rawId === 'string' ? rawId : '';

  const lookQuery = useLookDetailQuery(lookId, {
    enabled: router.isReady && lookId !== '',
    gcTime: 0,
  });

  const lookDetail = lookQuery.data?.look;

  const lookSalesData = useMemo(() => {
    return lookDetail ? getLookSalesData(lookDetail) : null;
  }, [lookDetail]);

  const { refetch } = lookQuery;
  const refreshLookDetails = useCallback(() => {
    void refetch();
  }, [refetch]);

  const contextValue = useMemo(
    () => ({
      lookDetail,
      isLoadingLook: lookQuery.isPending,
      refreshLookDetails,
      lookSalesData,
    }),
    [lookDetail, lookQuery.isPending, refreshLookDetails, lookSalesData],
  );

  return <LookDetailsContext.Provider value={contextValue}>{children}</LookDetailsContext.Provider>;
};

export default LookDetailsProvider;
