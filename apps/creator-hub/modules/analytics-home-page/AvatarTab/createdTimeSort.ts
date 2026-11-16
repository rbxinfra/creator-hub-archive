import {
  RAQIV2AvatarAssetBundleType,
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import { ColumnType } from '@modules/charts-generic/tables/types/GenericColumnType';
import type { CellDataType } from '@modules/charts-generic/tables/types/GenericTableType';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { RAQIV2BreakdownValue, RAQIV2QueryFilter } from '@modules/clients/analytics';
import { AvatarItemTargetType } from '@modules/clients/analytics/avatarItemTypes';
import type {
  CatalogSearchItemId,
  CatalogSearchItemIdsRequest,
  CatalogSearchItemIdsResponse,
} from '@modules/clients/catalog';
import type { RAQIV2TableRowID } from '@modules/experience-analytics-shared/adapters/genericRAQIV2TableAdapter';
import {
  breakdownValuesToRowID,
  getColumnBreakdowns,
} from '@modules/experience-analytics-shared/adapters/genericRAQIV2TableAdapter';
import type {
  PaginatedColumnRequest,
  RowDataResponse,
} from '@modules/experience-analytics-shared/components/RAQIV2/table/GenericDataTable';
import type { CustomColumnQueryContext } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedTableColumnConfig';
import type { PaginationResponse } from '@modules/experience-analytics-shared/hooks/usePaginatedRequest';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { arrayToChunks } from '@modules/miscellaneous/utils/helperUtils';
import type { ParsedAvatarItemKey } from './avatarItemKey';
import { keyToString, parseAvatarItemIdBreakdownValue } from './avatarItemKey';

// Matches the legacy tab, which only sorted the owner's 400 most recent items.
export const RecentItemWindowSize = 400;
export const RecentItemSearchPageSize: CatalogSearchItemIdsRequest['limit'] = 100;
// Catalog's item details multiget accepts at most 100 items; the sales check uses the same batches.
export const ItemLookupBatchSize = 100;

export type CatalogSearchFilter = Pick<CatalogSearchItemIdsRequest, 'category' | 'subcategory'>;

const AllCatalogCategories: CatalogSearchFilter = { category: 1 };

// Catalog search category/subcategory per type, following the legacy tab's mapping where Catalog
// still accepts it. Types without a subcategory search every type; the sales check still applies
// the type filter.
const catalogSearchFilterByAvatarType: Record<RAQIV2AvatarAssetBundleType, CatalogSearchFilter> = {
  [RAQIV2AvatarAssetBundleType.ClassicTShirts]: { category: 3, subcategory: 55 },
  [RAQIV2AvatarAssetBundleType.Shirts]: { category: 3, subcategory: 56 },
  [RAQIV2AvatarAssetBundleType.ClassicPants]: { category: 3, subcategory: 57 },
  [RAQIV2AvatarAssetBundleType.TShirtAccessories]: { category: 3, subcategory: 58 },
  [RAQIV2AvatarAssetBundleType.ShirtAccessories]: { category: 3, subcategory: 59 },
  [RAQIV2AvatarAssetBundleType.PantsAccessories]: { category: 3, subcategory: 60 },
  [RAQIV2AvatarAssetBundleType.Jackets]: { category: 3, subcategory: 61 },
  [RAQIV2AvatarAssetBundleType.Sweaters]: { category: 3, subcategory: 62 },
  [RAQIV2AvatarAssetBundleType.ShortsAccessories]: { category: 3, subcategory: 63 },
  [RAQIV2AvatarAssetBundleType.Shoes]: { category: 3, subcategory: 64 },
  [RAQIV2AvatarAssetBundleType.DressesAndSkirts]: { category: 3, subcategory: 65 },
  [RAQIV2AvatarAssetBundleType.Hats]: { category: 11, subcategory: 54 },
  [RAQIV2AvatarAssetBundleType.FaceAccessories]: { category: 11, subcategory: 21 },
  [RAQIV2AvatarAssetBundleType.NeckAccessories]: { category: 11, subcategory: 22 },
  [RAQIV2AvatarAssetBundleType.ShoulderAccessories]: { category: 11, subcategory: 23 },
  [RAQIV2AvatarAssetBundleType.FrontAccessories]: { category: 11, subcategory: 24 },
  [RAQIV2AvatarAssetBundleType.BackAccessories]: { category: 11, subcategory: 25 },
  [RAQIV2AvatarAssetBundleType.WaistAccessories]: { category: 11, subcategory: 26 },
  [RAQIV2AvatarAssetBundleType.AvatarAnimations]: { category: 12, subcategory: 38 },
  [RAQIV2AvatarAssetBundleType.Emotes]: { category: 12, subcategory: 39 },
  [RAQIV2AvatarAssetBundleType.Heads]: { category: 18, subcategory: 15 },
  [RAQIV2AvatarAssetBundleType.Hair]: { category: 18, subcategory: 20 },
  [RAQIV2AvatarAssetBundleType.DynamicHead]: { category: 18, subcategory: 66 },
  [RAQIV2AvatarAssetBundleType.Bodies]: { category: 18, subcategory: 67 },
  [RAQIV2AvatarAssetBundleType.FaceMakeup]: AllCatalogCategories,
  [RAQIV2AvatarAssetBundleType.LipMakeup]: AllCatalogCategories,
  [RAQIV2AvatarAssetBundleType.EyeMakeup]: AllCatalogCategories,
  [RAQIV2AvatarAssetBundleType.EyebrowAccessories]: AllCatalogCategories,
  [RAQIV2AvatarAssetBundleType.EyelashAccessories]: AllCatalogCategories,
  [RAQIV2AvatarAssetBundleType.AvatarBackground]: AllCatalogCategories,
};

export const getCatalogSearchFilter = (
  filters: readonly RAQIV2QueryFilter[],
): CatalogSearchFilter => {
  const typeFilter = filters.find(
    (filter) => filter.dimension === RAQIV2Dimension.AvatarAssetBundleType,
  );
  const isExclusionOrRange =
    typeFilter !== undefined && 'operation' in typeFilter && typeFilter.operation !== undefined;
  if (!typeFilter || isExclusionOrRange || typeFilter.values.length !== 1) {
    return AllCatalogCategories;
  }
  const [avatarType] = typeFilter.values;
  if (avatarType === undefined || !isValidEnumValue(RAQIV2AvatarAssetBundleType, avatarType)) {
    return AllCatalogCategories;
  }
  return catalogSearchFilterByAvatarType[avatarType];
};

export type RecentItem = CatalogSearchItemId;

export type SearchRecentItemsPage = (
  filter: CatalogSearchFilter,
  cursor: string | undefined,
) => Promise<CatalogSearchItemIdsResponse>;

export const fetchRecentItemWindow = async (
  searchPage: SearchRecentItemsPage,
  filter: CatalogSearchFilter,
): Promise<RecentItem[]> => {
  const items: RecentItem[] = [];
  let cursor: string | undefined;
  do {
    const page = await searchPage(filter, cursor);
    items.push(...page.items);
    cursor = page.items.length > 0 ? page.nextPageCursor : undefined;
  } while (cursor && items.length < RecentItemWindowSize);
  return items.slice(0, RecentItemWindowSize);
};

// Undefined where catalog has no created time for the item.
export type CreatedTimeLookup = (item: ParsedAvatarItemKey) => Date | undefined;

export type CreatedTimeSortClient = {
  getRecentItems: (filter: CatalogSearchFilter) => Promise<RecentItem[]>;
  getCreatedTimes: (items: ParsedAvatarItemKey[]) => Promise<CreatedTimeLookup>;
};

// Keyed by `keyToString`, like `CatalogItemDetailsMap`.
export type FetchItemDetails = (
  assetIds: number[],
  bundleIds: number[],
) => Promise<ReadonlyMap<string, { itemCreatedUtc?: Date }>>;

export const getCreatedTimesForItems = async (
  fetchDetails: FetchItemDetails,
  items: ParsedAvatarItemKey[],
): Promise<CreatedTimeLookup> => {
  const detailsMaps = await Promise.all(
    arrayToChunks(items, ItemLookupBatchSize).map((batch) =>
      fetchDetails(
        batch
          .filter(({ targetType }) => targetType !== AvatarItemTargetType.Bundle)
          .map(({ itemId }) => itemId),
        batch
          .filter(({ targetType }) => targetType === AvatarItemTargetType.Bundle)
          .map(({ itemId }) => itemId),
      ),
    ),
  );
  const details = new Map(detailsMaps.flatMap((detailsMap) => Array.from(detailsMap)));
  return (item) => details.get(keyToString(item))?.itemCreatedUtc;
};

const toAvatarItemKey = ({ id, isBundle }: RecentItem): ParsedAvatarItemKey => ({
  itemId: id,
  targetType: isBundle ? AvatarItemTargetType.Bundle : AvatarItemTargetType.AssetItem,
});

// Keyed by item; values are the breakdowns RAQI returned, so row IDs and the follow-up metric
// column filters match what those columns get back.
const getSalesBreakdownsByItem = async (
  items: ParsedAvatarItemKey[],
  fetchMetric: CustomColumnQueryContext['fetchMetric'],
): Promise<Map<string, RAQIV2BreakdownValue[]>> => {
  const responses = await Promise.all(
    arrayToChunks(items, ItemLookupBatchSize).map((batch) =>
      fetchMetric(RAQIV2Metric.ItemTotalTransactionCount, {
        granularity: { override: RAQIV2MetricGranularity.None },
        breakdown: {
          override: [RAQIV2Dimension.AvatarItemId, RAQIV2Dimension.AvatarItemTargetType],
        },
        filter: {
          intersect: [
            {
              dimension: RAQIV2Dimension.AvatarItemId,
              values: Array.from(new Set(batch.map(({ itemId }) => String(itemId)))),
            },
          ],
        },
        // Filtering on ID alone can match an asset and a bundle that share an ID, so allow two
        // rows per item.
        limit: { override: 2 * batch.length },
      }),
    ),
  );
  const breakdownsByItem = new Map<string, RAQIV2BreakdownValue[]>();
  responses.forEach((response) => {
    getColumnBreakdowns(response, RAQIV2MetricGranularity.None).forEach((breakdown) => {
      const item = parseAvatarItemIdBreakdownValue(breakdown);
      if (item) {
        breakdownsByItem.set(keyToString(item), breakdown);
      }
    });
  });
  return breakdownsByItem;
};

const createdTimeCell = (createdTime: Date | undefined): CellDataType => ({
  type: ColumnType.Timestamp,
  // Item details use Jan 1, 1970 for a missing created time. An empty value renders as a dash.
  value: createdTime === undefined || createdTime.getTime() === 0 ? '' : createdTime,
  format: { dateStyle: 'medium' },
});

type ColumnResponse = PaginationResponse<RowDataResponse<RAQIV2BreakdownValue[], RAQIV2TableRowID>>;

const getCreatedTimesOrUnknown = async (
  client: CreatedTimeSortClient,
  items: ParsedAvatarItemKey[],
): Promise<CreatedTimeLookup> => {
  try {
    return await client.getCreatedTimes(items);
  } catch (error) {
    logAnalyticsError('avatar items get created time', error);
    return () => undefined;
  }
};

const getCreatedTimeCellsForRows = async (
  client: CreatedTimeSortClient,
  rows: PaginatedColumnRequest<RAQIV2BreakdownValue[], RAQIV2TableRowID, string>['rows'],
): Promise<ColumnResponse> => {
  const parsedRows = rows.map(({ id, data }) => ({
    id,
    data,
    item: parseAvatarItemIdBreakdownValue(data),
  }));
  const createdTimeOf = await getCreatedTimesOrUnknown(
    client,
    parsedRows.flatMap(({ item }) => (item ? [item] : [])),
  );
  const values = parsedRows.map(({ id, data, item }) => ({
    rowId: id,
    data: createdTimeCell(item ? createdTimeOf(item) : undefined),
    rowData: data,
  }));
  return { values, total: values.length, nextPaginationToken: '' };
};

/**
 * Created Time column that can be the table's sorted column. Mirrors the legacy tab: rows are the
 * owner's most recent items in catalog search order, limited to items with sales in the selected
 * range and filters.
 */
export const buildGetCreatedTimeSortedData =
  (client: CreatedTimeSortClient) =>
  async (
    request: PaginatedColumnRequest<RAQIV2BreakdownValue[], RAQIV2TableRowID, string>,
    queryContext?: CustomColumnQueryContext,
  ): Promise<ColumnResponse> => {
    if (request.rows.length > 0) {
      return getCreatedTimeCellsForRows(client, request.rows);
    }
    if (!queryContext) {
      throw new Error('Sorting by created time needs the table query context');
    }

    try {
      const recentItems = await client.getRecentItems(getCatalogSearchFilter(queryContext.filter));
      const recentKeys = recentItems.map(toAvatarItemKey);
      const salesBreakdownsByItem = await getSalesBreakdownsByItem(
        recentKeys,
        queryContext.fetchMetric,
      );
      const itemsWithSales = recentKeys.flatMap((item) => {
        const breakdown = salesBreakdownsByItem.get(keyToString(item));
        return breakdown ? [{ item, breakdown }] : [];
      });
      const createdTimeOf = await getCreatedTimesOrUnknown(
        client,
        itemsWithSales.map(({ item }) => item),
      );

      const values = itemsWithSales.map(({ item, breakdown }) => ({
        rowId: breakdownValuesToRowID(breakdown),
        data: createdTimeCell(createdTimeOf(item)),
        rowData: breakdown,
      }));
      return { values, total: values.length, nextPaginationToken: '' };
    } catch (error) {
      logAnalyticsError('avatar items sort by created time', error);
      throw error;
    }
  };
