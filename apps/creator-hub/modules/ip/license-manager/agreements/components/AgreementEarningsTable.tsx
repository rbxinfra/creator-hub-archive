import { type FC, useCallback, useMemo, useState } from 'react';
import type { RevenueTargetEarningResponse } from '@rbx/client-content-licensing-api/v1';
import {
  Alert,
  Button,
  Icon,
  Link,
  ProgressCircle,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getBundleUrl, getCatalogUrl } from '@modules/miscellaneous/urls/www';
import CreatorName from '../../components/CreatorName';
import useCollectibleMatchItemDetails, {
  type CollectibleMatchItemDetails,
} from '../hooks/useCollectibleMatchItemDetails';
import { useGetRevenueTargetEarningsByAgreement } from '../hooks/useGetRevenueTargetEarningsByAgreement';
import {
  getCollectibleIsOnSale,
  getCollectibleMatchPresentation,
} from '../utils/collectibleMatchPresentation';

export type AgreementEarningsAudience = 'creator' | 'iph';

interface AgreementEarningsTableProps {
  agreementId: string;
  audience: AgreementEarningsAudience;
}

type DisplayableRevenueTargetEarning = RevenueTargetEarningResponse & {
  revenueTargetId: string;
};

type AgreementEarningsSortColumn = 'sales' | 'earnings';
type AgreementEarningsSortDirection = 'ascending' | 'descending';

interface AgreementEarningsSort {
  column: AgreementEarningsSortColumn;
  direction: AgreementEarningsSortDirection;
}

interface AgreementEarningsSortableHeaderProps {
  column: AgreementEarningsSortColumn;
  label: string;
  sortLabel: string;
  sort?: AgreementEarningsSort;
  onSort: (column: AgreementEarningsSortColumn) => void;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isDisplayableRevenueTargetEarning = (
  earning: RevenueTargetEarningResponse,
): earning is DisplayableRevenueTargetEarning =>
  typeof earning.revenueTargetId === 'string' && UUID_PATTERN.test(earning.revenueTargetId);

const getAgreementEarningsSalesCount = (
  collectibleDetails: CollectibleMatchItemDetails | undefined,
  transactionCount: number | undefined,
): number | undefined => {
  const details = collectibleDetails?.catalogItem;
  const isResellAllowed =
    collectibleDetails == null
      ? false
      : getCollectibleMatchPresentation(collectibleDetails).isResellAllowed;
  const marketplaceSales =
    collectibleDetails?.collectible.sales ??
    (details?.totalQuantity != null && details.unitsAvailableForConsumption != null
      ? details.totalQuantity - details.unitsAvailableForConsumption
      : undefined);

  return isResellAllowed ? marketplaceSales : transactionCount;
};

const AgreementEarningsSortableHeader = ({
  column,
  label,
  sortLabel,
  sort,
  onSort,
}: AgreementEarningsSortableHeaderProps) => {
  const isActive = sort?.column === column;
  const direction = isActive ? sort.direction : 'none';
  const iconDirection = isActive ? sort.direction : 'ascending';

  return (
    <TableHeaderCell
      align='end'
      aria-sort={direction}
      className='width-[25%] [&_span]:![overflow:visible]'>
      <Button
        variant='Link'
        size='XSmall'
        aria-label={sortLabel}
        onClick={() => onSort(column)}
        className='!padding-x-none !bg-[transparent] !content-muted hover:!content-default !text-title-medium ![overflow:visible] [&>div:first-child]:hidden'>
        <span className='relative'>
          <Icon
            name={
              iconDirection === 'ascending'
                ? 'icon-regular-arrow-small-up'
                : 'icon-regular-arrow-small-down'
            }
            size='XSmall'
            className={`absolute [right:calc(100%+var(--size-100))] top-[50%] [transform:translateY(-50%)] content-muted ${
              isActive
                ? ''
                : 'invisible group-hover/interactable:visible group-focus-within/interactable:visible'
            }`}
          />
          <span className='[display:contents]'>{label}</span>
        </span>
      </Button>
    </TableHeaderCell>
  );
};

const AgreementEarningsTable: FC<AgreementEarningsTableProps> = ({ agreementId, audience }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale ?? Locale.English), [locale]);
  const [sort, setSort] = useState<AgreementEarningsSort>();

  const earningsQuery = useGetRevenueTargetEarningsByAgreement(agreementId);

  const earnings = useMemo(
    () =>
      (earningsQuery.data?.revenueTargetEarnings ?? []).filter(isDisplayableRevenueTargetEarning),
    [earningsQuery.data],
  );
  const collectibleItemIds = useMemo(
    () => earnings.map(({ revenueTargetId }) => revenueTargetId),
    [earnings],
  );

  const collectibleDetailsQuery = useCollectibleMatchItemDetails(collectibleItemIds);
  const sortedEarnings = useMemo(() => {
    if (sort == null || audience !== 'iph') {
      return earnings;
    }

    return [...earnings].sort((left, right) => {
      const getSortValue = (earning: DisplayableRevenueTargetEarning): number | undefined =>
        sort.column === 'sales'
          ? getAgreementEarningsSalesCount(
              collectibleDetailsQuery.data?.[earning.revenueTargetId],
              earning.transactionCount,
            )
          : audience === 'iph'
            ? (earning.iphEarningsRobux ?? 0)
            : (earning.creatorEarningsRobux ?? 0);

      const leftValue = getSortValue(left);
      const rightValue = getSortValue(right);
      if (leftValue == null) {
        return rightValue == null ? 0 : 1;
      }
      if (rightValue == null) {
        return -1;
      }

      return sort.direction === 'ascending' ? leftValue - rightValue : rightValue - leftValue;
    });
  }, [audience, collectibleDetailsQuery.data, earnings, sort]);

  const handleSort = useCallback((column: AgreementEarningsSortColumn) => {
    setSort((currentSort) => ({
      column,
      direction:
        currentSort?.column === column && currentSort.direction === 'ascending'
          ? 'descending'
          : 'ascending',
    }));
  }, []);

  const saleStatusLabel = tPendingTranslation(
    'Sale status',
    'Column heading for collectible sale status',
    translationKey('Label.SaleStatus', TranslationNamespace.AgreementsManager),
  );
  const salesLabel = tPendingTranslation(
    'Sales',
    'Column heading for number of collectible sales',
    translationKey('Label.Sales', TranslationNamespace.AgreementsManager),
  );
  const earningsLabel = tPendingTranslation(
    'Earnings',
    'Column heading for agreement earnings measured in Robux',
    translationKey('Label.Earnings', TranslationNamespace.AgreementsManager),
  );
  const limitedQuantityLabel = tPendingTranslation(
    'This item is sold in limited quantity',
    'Tooltip explaining that a collectible has a capped number of copies available',
    translationKey('Description.LimitedQuantity', TranslationNamespace.AgreementsManager),
  );
  const sortBySalesLabel = tPendingTranslation(
    'Sort by Sales',
    'Accessible label for sorting agreement assets by number of sales',
    translationKey('Label.SortBySales', TranslationNamespace.AgreementsManager),
  );
  const sortByEarningsLabel = tPendingTranslation(
    'Sort by Earnings',
    'Accessible label for sorting agreement assets by earnings',
    translationKey('Label.SortByEarnings', TranslationNamespace.AgreementsManager),
  );

  if (
    earningsQuery.isPending ||
    (collectibleItemIds.length > 0 && collectibleDetailsQuery.isPending)
  ) {
    return (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          ariaLabel={translate('Label.Loading')}
          size='Medium'
        />
      </div>
    );
  }

  if (earningsQuery.isError || collectibleDetailsQuery.isError) {
    return (
      <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
        {translate('Error.LoadingData')}
      </Alert>
    );
  }

  if (earnings.length === 0) {
    return null;
  }

  const formatSales = (
    collectibleItemId: string,
    sold: number | undefined,
  ): { label: string; isLimitedQuantity: boolean } => {
    const collectibleDetails = collectibleDetailsQuery.data?.[collectibleItemId];
    const details = collectibleDetails?.catalogItem;
    const isResellAllowed =
      collectibleDetails == null
        ? false
        : getCollectibleMatchPresentation(collectibleDetails).isResellAllowed;

    if (sold == null) {
      return { label: '—', isLimitedQuantity: false };
    }

    if (isResellAllowed && details?.totalQuantity != null && details.totalQuantity > 0) {
      return {
        label: `${numberFormatter.format(sold)} of ${numberFormatter.format(details.totalQuantity)}`,
        isLimitedQuantity: true,
      };
    }

    return { label: numberFormatter.format(sold), isLimitedQuantity: false };
  };

  return (
    <section aria-label={earningsLabel} className='flex flex-col gap-medium'>
      <Table size='Medium' variant='Framed'>
        <TableHeader>
          <TableRow>
            {/* Even quarters keep the columns spaced consistently regardless of content length. */}
            <TableHeaderCell className='width-[25%]'>{translate('Label.Creation')}</TableHeaderCell>
            <TableHeaderCell className='width-[25%]'>{saleStatusLabel}</TableHeaderCell>
            {audience === 'iph' ? (
              <AgreementEarningsSortableHeader
                column='sales'
                label={salesLabel}
                sortLabel={sortBySalesLabel}
                sort={sort}
                onSort={handleSort}
              />
            ) : (
              <TableHeaderCell align='end' className='width-[25%]'>
                {salesLabel}
              </TableHeaderCell>
            )}
            {audience === 'iph' ? (
              <AgreementEarningsSortableHeader
                column='earnings'
                label={earningsLabel}
                sortLabel={sortByEarningsLabel}
                sort={sort}
                onSort={handleSort}
              />
            ) : (
              <TableHeaderCell align='end' className='width-[25%]'>
                {earningsLabel}
              </TableHeaderCell>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedEarnings.map((row) => {
            const details = collectibleDetailsQuery.data?.[row.revenueTargetId];
            const presentation =
              details == null ? undefined : getCollectibleMatchPresentation(details);
            const name = presentation?.name ?? row.revenueTargetId;
            const isOnSale = details == null ? undefined : getCollectibleIsOnSale(details);
            const itemHref =
              isOnSale === true && presentation?.targetId != null
                ? presentation.isBundle
                  ? getBundleUrl(presentation.targetId)
                  : getCatalogUrl(presentation.targetId)
                : undefined;
            const sales = formatSales(
              row.revenueTargetId,
              getAgreementEarningsSalesCount(details, row.transactionCount),
            );
            const creatorLabel = presentation?.creatorDisplayName
              ? tPendingTranslation(
                  'By {creatorName}',
                  'Creator attribution shown below a collectible item name.',
                  translationKey('Description.ByCreator', TranslationNamespace.AgreementsManager),
                  { creatorName: presentation.creatorDisplayName },
                )
              : undefined;

            const saleStatus =
              isOnSale == null
                ? undefined
                : isOnSale
                  ? tPendingTranslation(
                      'On sale',
                      'Collectible status when an item is currently available for sale',
                      translationKey('Label.OnSale', TranslationNamespace.AgreementsManager),
                    )
                  : tPendingTranslation(
                      'Off sale',
                      'Collectible status when an item is not currently available for sale',
                      translationKey('Label.OffSale', TranslationNamespace.AgreementsManager),
                    );

            return (
              <TableRow key={row.revenueTargetId} isHoverable>
                <TableCell className='content-emphasis'>
                  <div className='flex items-center gap-small'>
                    <div className='size-[36px] shrink-0 clip radius-small bg-shift-100'>
                      {presentation && (
                        <Thumbnail2d
                          alt={name}
                          targetId={presentation.thumbnailTargetId}
                          type={presentation.type}
                          size={presentation.size}
                          skeletonVariant='square'
                          containerClass='block height-full width-full'
                        />
                      )}
                    </div>
                    <div className='flex min-width-0 flex-col gap-xxsmall'>
                      {itemHref == null ? (
                        <span className='content-emphasis text-truncate-end'>{name}</span>
                      ) : (
                        <Link
                          href={itemHref}
                          target='_blank'
                          rel='noopener noreferrer'
                          isExternal={false}
                          color='Standard'
                          underline='hover'
                          className='min-width-0'>
                          {/* Foundation `Link` is a flex container, so truncation has to sit on a child. */}
                          <span className='content-emphasis text-truncate-end'>{name}</span>
                        </Link>
                      )}
                      {creatorLabel != null && (
                        <CreatorName
                          creatorName={creatorLabel}
                          hasVerifiedBadge={presentation?.creatorHasVerifiedBadge === true}
                          textClassName='text-body-medium content-muted text-truncate-end'
                        />
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className='content-emphasis'>
                  {saleStatus == null ? (
                    '—'
                  ) : (
                    <StatusBadge
                      label={saleStatus}
                      shape='Box'
                      size='Small'
                      variant={isOnSale ? 'Success' : 'Standard'}
                    />
                  )}
                </TableCell>
                <TableCell align='end' className='content-emphasis'>
                  <span className='inline-flex items-center gap-xsmall'>
                    <span>{sales.label}</span>
                    {sales.isLimitedQuantity && (
                      <Tooltip position='top-center' title={limitedQuantityLabel}>
                        <TooltipTrigger asChild>
                          <span className='inline-flex items-center content-muted'>
                            <Icon name='icon-regular-circle-i' size='Small' />
                          </span>
                        </TooltipTrigger>
                      </Tooltip>
                    )}
                  </span>
                </TableCell>
                <TableCell align='end' className='content-emphasis'>
                  <span className='inline-flex items-center gap-x-xsmall'>
                    <Icon name='icon-filled-robux' size='Small' />
                    <span>
                      {numberFormatter.format(
                        audience === 'iph'
                          ? (row.iphEarningsRobux ?? 0)
                          : (row.creatorEarningsRobux ?? 0),
                      )}
                    </span>
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
};

export default withTranslation(AgreementEarningsTable, [TranslationNamespace.AgreementsManager]);
