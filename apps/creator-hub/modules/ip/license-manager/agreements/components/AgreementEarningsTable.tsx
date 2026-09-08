import { type FC, useMemo } from 'react';
import type { RevenueTargetEarningResponse } from '@rbx/client-content-licensing-api/v1';
import {
  Alert,
  Icon,
  ProgressCircle,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useCollectibleMatchItemDetails from '../hooks/useCollectibleMatchItemDetails';
import useGetRevenueTargetEarningsByAgreement from '../hooks/useGetRevenueTargetEarningsByAgreement';
import { getCollectibleMatchPresentation } from './collectibleMatchPresentation';

export type AgreementEarningsAudience = 'creator' | 'iph';

interface AgreementEarningsTableProps {
  agreementId: string;
  audience: AgreementEarningsAudience;
}

type DisplayableRevenueTargetEarning = RevenueTargetEarningResponse & {
  revenueTargetId: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isDisplayableRevenueTargetEarning = (
  earning: RevenueTargetEarningResponse,
): earning is DisplayableRevenueTargetEarning =>
  typeof earning.revenueTargetId === 'string' && UUID_PATTERN.test(earning.revenueTargetId);

const AgreementEarningsTable: FC<AgreementEarningsTableProps> = ({ agreementId, audience }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale ?? Locale.English), [locale]);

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

  const formatSales = (collectibleItemId: string, transactionCount: number | undefined): string => {
    const collectibleDetails = collectibleDetailsQuery.data?.[collectibleItemId];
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
    const sold = isResellAllowed ? marketplaceSales : transactionCount;

    if (sold == null) {
      return '—';
    }

    if (isResellAllowed && details?.totalQuantity != null && details.totalQuantity > 0) {
      return `${numberFormatter.format(sold)} of ${numberFormatter.format(details.totalQuantity)}`;
    }

    return numberFormatter.format(sold);
  };

  return (
    <section aria-label={earningsLabel} className='flex flex-col gap-medium'>
      <Table size='Medium' variant='Framed'>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>{translate('Label.Creation')}</TableHeaderCell>
            <TableHeaderCell>{saleStatusLabel}</TableHeaderCell>
            <TableHeaderCell align='end'>{salesLabel}</TableHeaderCell>
            <TableHeaderCell align='end'>{earningsLabel}</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {earnings.map((row) => {
            const details = collectibleDetailsQuery.data?.[row.revenueTargetId];
            const presentation =
              details == null ? undefined : getCollectibleMatchPresentation(details);
            const name = presentation?.name ?? row.revenueTargetId;
            const isOnSale =
              details?.catalogItem?.isOffSale == null ? undefined : !details.catalogItem.isOffSale;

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
                <TableCell>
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
                    <span className='text-truncate-end'>{name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  {saleStatus == null ? (
                    '—'
                  ) : (
                    <StatusBadge
                      label={saleStatus}
                      size='Small'
                      variant={isOnSale ? 'Success' : 'Standard'}
                    />
                  )}
                </TableCell>
                <TableCell align='end'>
                  {formatSales(row.revenueTargetId, row.transactionCount)}
                </TableCell>
                <TableCell align='end'>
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
