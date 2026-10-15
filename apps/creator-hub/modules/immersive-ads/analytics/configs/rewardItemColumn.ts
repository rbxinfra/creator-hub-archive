import { ThumbnailTypes } from '@rbx/thumbnails';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ColumnType } from '@modules/charts-generic/tables/types/GenericColumnType';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import type { RAQIV2TableRowID } from '@modules/experience-analytics-shared/adapters/genericRAQIV2TableAdapter';
import type {
  PaginatedColumnRequest,
  RowDataResponse,
} from '@modules/experience-analytics-shared/components/RAQIV2/table/GenericDataTable';
import type { TAnalyticsCustomTableColumnConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedTableColumnConfig';
import type { PaginationResponse } from '@modules/experience-analytics-shared/hooks/usePaginatedRequest';
import type { ItemMonetizationApiClient } from '@modules/experience-monetization/context/ItemMonetizationClientProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type RewardItemRow = RowDataResponse<RAQIV2BreakdownValue[], RAQIV2TableRowID>;

const THUMBNAIL_SIZE = 40;

// Reward ids are developer product ids. The reporting pipeline currently emits
// them bare, but prefixing them `devproduct_` is how the monetization adapter
// would resolve names server-side, so accept both.
const DEV_PRODUCT_PREFIX = 'devproduct_';

// Reward item tables break down by the reward dimension alone, so the reward id
// is the row's only breakdown value. The total row has none.
export const parseRewardId = (breakdowns: RAQIV2BreakdownValue[]): number | undefined => {
  const raw = breakdowns[0]?.value ?? '';
  const id = Number(
    raw.startsWith(DEV_PRODUCT_PREFIX) ? raw.slice(DEV_PRODUCT_PREFIX.length) : raw,
  );
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};

const makeGetRewardItemData =
  (universeId: number, client: ItemMonetizationApiClient) =>
  async (
    request: PaginatedColumnRequest<RAQIV2BreakdownValue[], RAQIV2TableRowID, string>,
  ): Promise<PaginationResponse<RewardItemRow>> => {
    const { rows } = request;
    if (rows.length === 0) {
      return { values: [], total: 0, nextPaginationToken: '' };
    }

    const rewardIds = rows
      .map(({ data }) => parseRewardId(data))
      .filter((id): id is number => id !== undefined);

    // A failed lookup still shows every row by its id rather than blanking the
    // column, since the id is what the creator configured the reward with.
    const productsById = new Map<number, { name: string; imageUrl: string }>();
    try {
      const { data: products } = await client.getCachedDeveloperProducts(universeId, rewardIds);
      const imageUrls = await Promise.all(
        products.map((product) =>
          product.iconImageAssetId
            ? client.getThumbnailImageUrl(ThumbnailTypes.assetThumbnail, product.iconImageAssetId)
            : Promise.resolve(''),
        ),
      );
      products.forEach((product, index) => {
        productsById.set(product.productId, {
          name: product.name,
          imageUrl: imageUrls[index] ?? '',
        });
      });
    } catch {
      logAnalyticsError('immersive ads reward item metadata');
    }

    const values = rows.map(({ id, data }): RewardItemRow => {
      const rewardId = parseRewardId(data);
      const product = rewardId === undefined ? undefined : productsById.get(rewardId);
      const idLabel = rewardId === undefined ? (data[0]?.value ?? '') : String(rewardId);
      const name = product?.name ?? '';
      return {
        rowId: id,
        data: {
          type: ColumnType.Image,
          src: product?.imageUrl ?? '',
          text: name === '' ? idLabel : name,
          description: name === '' ? undefined : idLabel,
          width: THUMBNAIL_SIZE,
          height: THUMBNAIL_SIZE,
        },
        rowData: data,
      };
    });
    return { values, total: values.length, nextPaginationToken: '' };
  };

// The design's reward cell is a thumbnail with the reward name and id. Analytics
// only knows the id, so the table hides its breakdown label column and renders
// this one in its place.
const makeRewardItemColumn = (universeId: number, client: ItemMonetizationApiClient) =>
  ({
    key: 'RewardItem',
    titleKey: translationKey('Label.RewardItem', TranslationNamespace.ImmersiveAdsAnalytics),
    columnType: ColumnType.Image,
    getData: makeGetRewardItemData(universeId, client),
  }) as const satisfies TAnalyticsCustomTableColumnConfig;

export default makeRewardItemColumn;
