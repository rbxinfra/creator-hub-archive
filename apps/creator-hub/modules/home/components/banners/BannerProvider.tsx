import React, { createContext, useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import {
  type BannerConfiguration,
  BannerConfigurationFromJSON,
} from '@rbx/client-creator-home-api/v1';
import { useLocalStorage } from '@rbx/react-utilities';
import Creator from '@modules/miscellaneous/common/enums/Creator';
import useGetCreatorHubFeatures, {
  getCreatorHubFeaturesQueryKey,
} from '@modules/react-query/creatorHome/useGetCreatorHubFeatures';
import { useCreator } from '../../providers/CreatorProvider';

type TCachedBanner = BannerConfiguration & { creatorHubId: string; bannerCacheExpiry?: string };

type TBannerContextValue = {
  bannerData?: BannerConfiguration;
  clearBannerData: (bannerId: string | undefined) => void;
};

const BannerContext = createContext<TBannerContextValue>({
  clearBannerData: () => {},
});

const HOUR_IN_MS = 60 * 60 * 1000;

const BannerProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { context } = useCreator();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [cachedBanner, setCachedBanner] = useLocalStorage<TCachedBanner | null>(
    `creatorHubBanner.${context.id}`,
    null,
  );
  const enabled =
    router.isReady && !(router.query.groupId && context.type === Creator.User) && !!context.id;
  const initialBanner = useMemo(() => {
    // oxlint-disable-next-line react/purity -- the cached banner's one-hour TTL is checked against the current time
    const now = new Date();
    if (
      typeof cachedBanner === 'object' &&
      cachedBanner !== null &&
      typeof cachedBanner.banner === 'string' &&
      'creatorHubId' in cachedBanner &&
      cachedBanner.creatorHubId === context.id &&
      'expiry' in cachedBanner &&
      typeof cachedBanner.expiry === 'string' &&
      new Date(cachedBanner.expiry) > now &&
      'bannerCacheExpiry' in cachedBanner &&
      typeof cachedBanner.bannerCacheExpiry === 'string' &&
      new Date(cachedBanner.bannerCacheExpiry) > now
    ) {
      return BannerConfigurationFromJSON(cachedBanner);
    }
    return undefined;
  }, [cachedBanner, context.id]);
  const { data, dataUpdatedAt, isPending, isError, isFetched } = useGetCreatorHubFeatures(
    context.id,
    context.type,
    enabled,
  );
  const bannerData = !enabled
    ? undefined
    : isPending || isError
      ? (data?.banners[0] ?? initialBanner)
      : data?.banners[0];

  useEffect(() => {
    if (!isFetched || isError) {
      return;
    }
    const banner = data?.banners[0];
    setCachedBanner(
      banner
        ? {
            ...banner,
            creatorHubId: context.id,
            bannerCacheExpiry: new Date(dataUpdatedAt + HOUR_IN_MS).toString(),
          }
        : null,
    );
  }, [data, dataUpdatedAt, isFetched, isError, context.id, setCachedBanner]);

  const clearBannerData = useCallback(
    (bannerId: string | undefined) => {
      const queryKey = getCreatorHubFeaturesQueryKey(context.id, context.type);
      void queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, { banners: [] });
      setCachedBanner((currentBanner) =>
        currentBanner?.banner === bannerId ? null : currentBanner,
      );
    },
    [context.id, context.type, queryClient, setCachedBanner],
  );

  const bannerContextValue = React.useMemo(() => {
    return {
      bannerData,
      clearBannerData,
    };
  }, [bannerData, clearBannerData]);

  return <BannerContext.Provider value={bannerContextValue}>{children}</BannerContext.Provider>;
};

export { BannerContext, BannerProvider };
