import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import type { RobloxCatalogApiMultigetItemDetailsRequestItem } from '@rbx/client-catalog/v1';
import {
  RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum,
  V1SearchItemsGetCreatorTypeEnum,
  V1SearchItemsGetSortTypeEnum,
} from '@rbx/client-catalog/v1';
import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import { CircularProgress, Grid, Typography } from '@rbx/ui';
import {
  enableAvatarAnalyticsCreatedTimeSort,
  showTaxonomyOnAvatarItemAnalyticsTab,
} from '@generated/flags/avatarMarketplace';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatSingleDate } from '@modules/charts-generic/charts/formatters/timeFormatters';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import useLocale from '@modules/charts-generic/context/useLocale';
import { AvatarItemTargetType, OwnerType } from '@modules/clients/analytics';
import catalogClient from '@modules/clients/catalog';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import { useAnalyticsOwnerOverride } from '@modules/experience-analytics-shared/context/AnalyticsOwnerOverrideProvider';
import type { AvatarItemRef } from '@modules/experience-analytics-shared/context/AvatarItemNamesMapProvider';
import { AvatarItemNamesMapProvider } from '@modules/experience-analytics-shared/context/AvatarItemNamesMapProvider';
import { CreatorResourceProvider } from '@modules/experience-analytics-shared/context/resourceContexts/CreatorResourceProvider';
import useOwner from '@modules/experience-analytics-shared/context/useOwner';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ParsedAvatarItemKey } from './avatarItemKey';
import { keyToString, normalizeTargetTypeFromBreakdown } from './avatarItemKey';
import type { AvatarItemDetailsClient, CatalogItemDetailsMap } from './buildAvatarItemPageConfig';
import { buildAvatarItemPageConfig } from './buildAvatarItemPageConfig';
import type { CreatedTimeSortClient, SearchRecentItemsPage } from './createdTimeSort';
import {
  fetchRecentItemWindow,
  getCreatedTimesForItems,
  RecentItemSearchPageSize,
} from './createdTimeSort';
import { fetchCachedItemCategoryNames } from './itemCategoryNames';

// The recent item window doesn't depend on the date range, so date and filter changes reuse it.
// `ensureQueryData` returns cached data however stale it is, so gcTime is what bounds the reuse.
const RecentItemWindowCacheTime = 5 * 60_000;

// Catalog API returns BundleType per the canonical bundles_service.proto
// (Body=1, AvatarAnimations=2, Shoes=3, DynamicHead=4). DAA emits, and
// AvatarItemType encodes, BundlesGatewayService.proto values
// (Body=1, DynamicHead=2, Shoes=3, AvatarAnimations=4). Translate at this
// boundary so CatalogItemDetailsMap.bundleType matches the AvatarItemType
// convention used downstream.
const catalogBundleTypeToAvatarItemTypeBundleValue: Record<number, number> = {
  1: 1, // Body
  2: 4, // AvatarAnimations
  3: 3, // Shoes
  4: 2, // DynamicHead
};

const getCatalogItemDetailsMap = async (
  request: RobloxCatalogApiMultigetItemDetailsRequestItem[],
): Promise<CatalogItemDetailsMap> => {
  const res = await catalogClient.postItemDetails(request);
  const catalogItemDetailsMap: CatalogItemDetailsMap = new Map();
  res?.data?.forEach((element) => {
    if (!element.id) {
      return;
    }
    const itemKey: ParsedAvatarItemKey = {
      itemId: element.id,
      targetType: element.bundleType ? AvatarItemTargetType.Bundle : AvatarItemTargetType.AssetItem,
    };
    const translatedBundleType =
      element.bundleType !== undefined
        ? (catalogBundleTypeToAvatarItemTypeBundleValue[element.bundleType] ?? element.bundleType)
        : undefined;
    catalogItemDetailsMap.set(keyToString(itemKey), {
      name: element.name ?? '',
      assetType: element.assetType,
      bundleType: translatedBundleType,
      itemCreatedUtc: element.itemCreatedUtc ? new Date(element.itemCreatedUtc) : new Date(0),
    });
  });
  return catalogItemDetailsMap;
};

const fetchCachedItemDetails = (
  queryClient: QueryClient,
  assetIds: number[],
  bundleIds: number[],
): Promise<CatalogItemDetailsMap> => {
  const normalizedAssetIds = Array.from(new Set(assetIds)).sort((a, b) => a - b);
  const normalizedBundleIds = Array.from(new Set(bundleIds)).sort((a, b) => a - b);
  const request: RobloxCatalogApiMultigetItemDetailsRequestItem[] = [
    ...assetIds.map((id) => ({
      itemType: RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum.NUMBER_1,
      id,
    })),
    ...bundleIds.map((id) => ({
      itemType: RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum.NUMBER_2,
      id,
    })),
  ];
  return queryClient.ensureQueryData({
    queryKey: ['catalog', 'getItemDetails', normalizedAssetIds, normalizedBundleIds],
    queryFn: () => getCatalogItemDetailsMap(request),
    staleTime: 60_000,
  });
};

const getNamesByItemId = (itemDetails: CatalogItemDetailsMap): Map<string, string> => {
  const names = new Map<string, string>();
  itemDetails.forEach((value, key) => {
    const itemId = key.split('_')[1];
    if (itemId) {
      names.set(itemId, value.name);
    }
  });
  return names;
};

const MigratedAvatarTabContent: FunctionComponent = () => {
  const locale = useLocale();
  const { startDate, endDate } = useAnalyticsCurrentDateRangeBundle();
  const { translate } = useRAQIV2TranslationDependencies();
  const owner = useOwner();
  const ownerOverride = useAnalyticsOwnerOverride();
  const queryClient = useQueryClient();
  const { ready: isTaxonomyFlagReady, value: showTaxonomyColumn } = useFlag(
    showTaxonomyOnAvatarItemAnalyticsTab,
  );
  const { ready: isCreatedTimeSortFlagReady, value: isCreatedTimeSortEnabled } = useFlag(
    enableAvatarAnalyticsCreatedTimeSort,
  );

  const [avatarItemNamesMap, setAvatarItemNamesMap] = useState<Map<string, string>>(new Map());

  const dateDescriptionElement = useMemo(
    () => (
      <Typography variant='body1' data-testid='date-description'>
        {translate(
          translationKey('Description.DataFromDateRange', TranslationNamespace.Analytics),
          {
            startDate: formatSingleDate(locale, startDate),
            endDate: formatSingleDate(locale, endDate),
          },
        )}
      </Typography>
    ),
    [translate, locale, startDate, endDate],
  );

  // Create the client for fetching avatar item details with caching
  const avatarItemDetailsClient: AvatarItemDetailsClient = useMemo(() => {
    const getCachedItemDetails = async (
      assetIds: number[],
      bundleIds: number[],
    ): Promise<CatalogItemDetailsMap> => {
      const res = await fetchCachedItemDetails(queryClient, assetIds, bundleIds);
      setAvatarItemNamesMap(getNamesByItemId(res));
      return res;
    };

    return {
      getCachedItemDetails,
      getCachedItemCategoryNames: (assetIds, bundleIds) =>
        fetchCachedItemCategoryNames(queryClient, assetIds, bundleIds),
    };
  }, [queryClient, setAvatarItemNamesMap]);

  const fetchAvatarItemNames = useCallback(
    async (items: AvatarItemRef[]): Promise<Map<string, string>> => {
      const assetIds: number[] = [];
      const bundleIds: number[] = [];
      items.forEach(({ itemId, targetType }) => {
        const ids =
          normalizeTargetTypeFromBreakdown(targetType) === AvatarItemTargetType.Bundle
            ? bundleIds
            : assetIds;
        ids.push(Number(itemId));
      });
      return getNamesByItemId(await fetchCachedItemDetails(queryClient, assetIds, bundleIds));
    },
    [queryClient],
  );

  const createdTimeSortClient: CreatedTimeSortClient | undefined = useMemo(() => {
    if (!isCreatedTimeSortEnabled || !owner.isFetched) {
      return undefined;
    }
    const { ownerType, ownerId } = owner;
    const searchPage: SearchRecentItemsPage = (filter, cursor) =>
      catalogClient.searchItemIds({
        ...filter,
        creatorType:
          ownerType === OwnerType.Group
            ? V1SearchItemsGetCreatorTypeEnum.NUMBER_2
            : V1SearchItemsGetCreatorTypeEnum.NUMBER_1,
        creatorTargetId: ownerId,
        sortType: V1SearchItemsGetSortTypeEnum.NUMBER_3,
        includeNotForSale: true,
        limit: RecentItemSearchPageSize,
        cursor,
      });

    return {
      getRecentItems: (filter) =>
        queryClient.ensureQueryData({
          queryKey: [
            'catalog',
            'searchItemIds',
            ownerType,
            ownerId,
            filter.category,
            filter.subcategory ?? null,
          ],
          queryFn: () => fetchRecentItemWindow(searchPage, filter),
          gcTime: RecentItemWindowCacheTime,
        }),
      // Skips getCachedItemDetails, which would replace the chart names map with each batch.
      getCreatedTimes: (items) =>
        getCreatedTimesForItems(
          (assetIds, bundleIds) => fetchCachedItemDetails(queryClient, assetIds, bundleIds),
          items,
        ),
    };
  }, [isCreatedTimeSortEnabled, owner, queryClient]);

  const pageConfig = useMemo(() => {
    if (!isTaxonomyFlagReady || !isCreatedTimeSortFlagReady || !owner?.isFetched) {
      return undefined;
    }
    return buildAvatarItemPageConfig(
      owner,
      dateDescriptionElement,
      translate,
      avatarItemDetailsClient,
      {
        showTaxonomyOnAvatarItemAnalyticsTab: showTaxonomyColumn,
        ownerOverrideParams: ownerOverride,
        createdTimeSortClient,
      },
    );
  }, [
    owner,
    dateDescriptionElement,
    translate,
    avatarItemDetailsClient,
    isTaxonomyFlagReady,
    isCreatedTimeSortFlagReady,
    showTaxonomyColumn,
    ownerOverride,
    createdTimeSortClient,
  ]);

  if (pageConfig === undefined) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  return (
    <CreatorResourceProvider>
      <AvatarItemNamesMapProvider
        initialMap={avatarItemNamesMap}
        fetchItemNames={fetchAvatarItemNames}>
        <Grid container direction='column'>
          <CreatorAnalyticsLayout config={pageConfig} />
        </Grid>
      </AvatarItemNamesMapProvider>
    </CreatorResourceProvider>
  );
};

export default withTranslation(MigratedAvatarTabContent, [
  TranslationNamespace.AvatarAnalytics,
  TranslationNamespace.Analytics,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Table,
  TranslationNamespace.Creations,
  TranslationNamespace.Taxonomy,
  TranslationNamespace.ConfigureItem,
]);
