import { type FC, useMemo } from 'react';
import type { RevenueTargetEarningResponse } from '@rbx/client-content-licensing-api/v1';
import { RevenueTargetType } from '@rbx/client-content-licensing-api/v1';
import {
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
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  getSalesAvenueThumbnailSize,
  getSalesAvenueThumbnailTarget,
  SalesAvenueProductType,
  type SalesAvenueDisplaySelection,
} from '@modules/licenses/utils/salesAvenue';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import { useResolveRevenueTargets } from '../hooks/useResolveRevenueTargets';
import type { AgreementEarningsAudience } from './AgreementEarningsTable';

export type CollaborationRevenueTargetEarning = RevenueTargetEarningResponse & {
  revenueTargetId: string;
  revenueTargetType: typeof RevenueTargetType.DeveloperProduct | typeof RevenueTargetType.GamePass;
};

const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

export const isCollaborationRevenueTargetEarning = (
  earning: RevenueTargetEarningResponse,
): earning is CollaborationRevenueTargetEarning =>
  typeof earning.revenueTargetId === 'string' &&
  POSITIVE_INTEGER_PATTERN.test(earning.revenueTargetId) &&
  (earning.revenueTargetType === RevenueTargetType.DeveloperProduct ||
    earning.revenueTargetType === RevenueTargetType.GamePass);

const getRevenueTargetKey = (
  revenueTargetType: CollaborationRevenueTargetEarning['revenueTargetType'],
  revenueTargetId: string,
): string => `${revenueTargetType}:${revenueTargetId}`;

const getResolvedTargetKey = (revenueTarget: SalesAvenueDisplaySelection): string =>
  getRevenueTargetKey(
    revenueTarget.type === SalesAvenueProductType.GamePass
      ? RevenueTargetType.GamePass
      : RevenueTargetType.DeveloperProduct,
    String(revenueTarget.id),
  );

interface CollaborationAgreementEarningsTableProps {
  audience: AgreementEarningsAudience;
  earnings: CollaborationRevenueTargetEarning[];
  universeId?: number;
}

interface EarningsGroupProps {
  audience: AgreementEarningsAudience;
  earnings: CollaborationRevenueTargetEarning[];
  heading: string;
  resolvedTargetsByKey: ReadonlyMap<string, SalesAvenueDisplaySelection>;
}

const EarningsGroup: FC<EarningsGroupProps> = ({
  audience,
  earnings,
  heading,
  resolvedTargetsByKey,
}) => {
  const { locale } = useLocalization();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale ?? Locale.English), [locale]);
  const salesLabel = tPendingTranslation(
    'Sales',
    'Column heading for number of collectible sales',
    translationKey('Label.Sales', TranslationNamespace.AgreementsManager),
  );
  const saleStatusLabel = tPendingTranslation(
    'Sale status',
    'Column heading for collectible sale status',
    translationKey('Label.SaleStatus', TranslationNamespace.AgreementsManager),
  );
  const onSaleLabel = tPendingTranslation(
    'On sale',
    'Collectible status when an item is currently available for sale',
    translationKey('Label.OnSale', TranslationNamespace.AgreementsManager),
  );
  const offSaleLabel = tPendingTranslation(
    'Off sale',
    'Collectible status when an item is not currently available for sale',
    translationKey('Label.OffSale', TranslationNamespace.AgreementsManager),
  );
  const earningsLabel = tPendingTranslation(
    'Earnings',
    'Column heading for agreement earnings measured in Robux',
    translationKey('Label.Earnings', TranslationNamespace.AgreementsManager),
  );

  return (
    <section aria-label={heading} className='flex flex-col gap-medium'>
      <h3 className='text-heading-small content-emphasis'>{heading}</h3>
      <Table size='Medium' variant='Framed'>
        <TableHeader>
          <TableRow>
            {/* Even quarters keep separate product tables aligned regardless of content length. */}
            <TableHeaderCell className='width-[25%]'>{translate('Label.Creation')}</TableHeaderCell>
            <TableHeaderCell className='width-[25%]'>{saleStatusLabel}</TableHeaderCell>
            <TableHeaderCell align='end' className='width-[25%]'>
              {salesLabel}
            </TableHeaderCell>
            <TableHeaderCell align='end' className='width-[25%]'>
              {earningsLabel}
            </TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {earnings.map((earning) => {
            const resolvedTarget = resolvedTargetsByKey.get(
              getRevenueTargetKey(earning.revenueTargetType, earning.revenueTargetId),
            );
            const thumbnail =
              resolvedTarget == null ? undefined : getSalesAvenueThumbnailTarget(resolvedTarget);
            const creation = (
              <div className='flex items-center gap-small'>
                <div className='size-[36px] shrink-0 clip radius-small bg-shift-100'>
                  {resolvedTarget != null && thumbnail != null && (
                    <Thumbnail2d
                      alt={resolvedTarget.name}
                      targetId={thumbnail.targetId}
                      type={thumbnail.type}
                      size={getSalesAvenueThumbnailSize(resolvedTarget)}
                      skeletonVariant='square'
                      containerClass='block height-full width-full'
                    />
                  )}
                </div>
                <span className='text-truncate-end'>
                  {resolvedTarget?.name ?? earning.revenueTargetId}
                </span>
              </div>
            );
            const productHref =
              resolvedTarget?.type === SalesAvenueProductType.GamePass
                ? www.getGamePassUrl(resolvedTarget.id)
                : undefined;

            return (
              <TableRow
                key={getRevenueTargetKey(earning.revenueTargetType, earning.revenueTargetId)}
                isHoverable>
                <TableCell>
                  {productHref == null ? (
                    creation
                  ) : (
                    <Link
                      href={productHref}
                      target='_blank'
                      rel='noopener noreferrer'
                      isExternal
                      color='Standard'
                      underline='none'>
                      {creation}
                    </Link>
                  )}
                </TableCell>
                <TableCell>
                  {resolvedTarget?.isForSale == null ? (
                    '—'
                  ) : (
                    <StatusBadge
                      label={resolvedTarget.isForSale ? onSaleLabel : offSaleLabel}
                      size='Small'
                      variant={resolvedTarget.isForSale ? 'Success' : 'Standard'}
                    />
                  )}
                </TableCell>
                <TableCell align='end'>
                  {earning.transactionCount == null
                    ? '—'
                    : numberFormatter.format(earning.transactionCount)}
                </TableCell>
                <TableCell align='end'>
                  <span className='inline-flex items-center gap-x-xsmall'>
                    <Icon name='icon-filled-robux' size='Small' />
                    <span>
                      {numberFormatter.format(
                        audience === 'iph'
                          ? (earning.iphEarningsRobux ?? 0)
                          : (earning.creatorEarningsRobux ?? 0),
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

const CollaborationAgreementEarningsTable: FC<CollaborationAgreementEarningsTableProps> = ({
  audience,
  earnings,
  universeId,
}) => {
  const { translate } = useTranslation();
  const resolvedTargetsQuery = useResolveRevenueTargets({
    universeId,
    revenueTargets: earnings,
    allowPartialResults: true,
  });
  const resolvedTargetsByKey = useMemo(
    () =>
      new Map(
        (resolvedTargetsQuery.data ?? []).map((revenueTarget) => [
          getResolvedTargetKey(revenueTarget),
          revenueTarget,
        ]),
      ),
    [resolvedTargetsQuery.data],
  );
  const gamePasses = useMemo(
    () =>
      earnings.filter(({ revenueTargetType }) => revenueTargetType === RevenueTargetType.GamePass),
    [earnings],
  );
  const developerProducts = useMemo(
    () =>
      earnings.filter(
        ({ revenueTargetType }) => revenueTargetType === RevenueTargetType.DeveloperProduct,
      ),
    [earnings],
  );

  if (earnings.length === 0) {
    return null;
  }

  if (resolvedTargetsQuery.isLoading) {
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

  return (
    <div className='flex flex-col gap-large'>
      {gamePasses.length > 0 && (
        <EarningsGroup
          audience={audience}
          earnings={gamePasses}
          heading={translate('Label.GamePasses')}
          resolvedTargetsByKey={resolvedTargetsByKey}
        />
      )}
      {developerProducts.length > 0 && (
        <EarningsGroup
          audience={audience}
          earnings={developerProducts}
          heading={translate('Label.DeveloperProducts')}
          resolvedTargetsByKey={resolvedTargetsByKey}
        />
      )}
    </div>
  );
};

export default withTranslation(CollaborationAgreementEarningsTable, [
  TranslationNamespace.AgreementsManager,
]);
