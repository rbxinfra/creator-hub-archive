import { memo, useMemo } from 'react';
import NextLink from 'next/link';
import { Icon, Skeleton, StatusBadge } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { Avatar, TableCell, TableRow } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { FROM_SHOP_FREE_TRIALS } from '../../constants';
import type { FreeTrialPass, FreeTrialPassMetricState, FreeTrialPassMetrics } from '../types';
import { FreeTrialsTableRowCheckbox } from './FreeTrialsTableCheckbox';

// TODO: replace with the per-pass trials started count once the metric exists.
const TRIALS_STARTED_PLACEHOLDER = '-';
const REVENUE_UNAVAILABLE_PLACEHOLDER = '-';
const METRIC_UNAVAILABLE_PLACEHOLDER = '-';
const MAX_RATE_FRACTION_DIGITS = 2;

type Props = {
  universeId: number;
  pass: FreeTrialPass;
  showTrialsStarted?: boolean;
  showRevenue?: boolean;
  isRevenueLoading?: boolean;
  /** Renders the per-pass analytics cells from these values. Replaces trials started. */
  metrics?: FreeTrialPassMetrics;
};

function RevenueCellContent({
  revenue,
  isLoading,
}: {
  revenue: number | undefined;
  isLoading?: boolean;
}) {
  const { locale } = useLocalization();

  if (isLoading) {
    return <Skeleton variant='Text' width={64} height={16} />;
  }

  if (revenue === undefined) {
    return <span className='text-body-medium'>{REVENUE_UNAVAILABLE_PLACEHOLDER}</span>;
  }

  return (
    <span className='flex items-center justify-start gap-xsmall'>
      <Icon name='icon-filled-robux' size='Small' aria-label='Robux' />
      <span className='text-body-medium'>
        {new Intl.NumberFormat(locale ?? undefined).format(revenue)}
      </span>
    </span>
  );
}

function MetricCellContent({
  metric,
  gamePassId,
  formatValue,
  missingValue,
}: {
  metric: FreeTrialPassMetricState;
  gamePassId: number;
  formatValue: (value: number) => string;
  /** Shown when the pass has no row. Omitted shows the unavailable placeholder. */
  missingValue?: number;
}) {
  if (metric.isLoading) {
    return <Skeleton variant='Text' width={64} height={16} />;
  }

  // A failed request stays unavailable even when a missing row would otherwise default.
  const value = metric.isError ? undefined : (metric.data.get(gamePassId) ?? missingValue);
  return (
    <span className='text-body-medium'>
      {value === undefined ? METRIC_UNAVAILABLE_PLACEHOLDER : formatValue(value)}
    </span>
  );
}

function FreeTrialsTableRow({
  universeId,
  pass,
  showTrialsStarted = false,
  showRevenue = false,
  isRevenueLoading,
  metrics,
}: Props) {
  const { translate, translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();

  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale ?? undefined), [locale]);
  // Rates are 0 to 1 ratios
  const rateFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale ?? undefined, {
        style: 'percent',
        maximumFractionDigits: MAX_RATE_FRACTION_DIGITS,
      }),
    [locale],
  );

  const configureUrl = dashboard.getConfigurePassSalesUrl(universeId, pass.gamePassId);

  return (
    <TableRow hover>
      <TableCell padding='checkbox' align='center' className='padding-xlarge'>
        <FreeTrialsTableRowCheckbox
          pass={pass}
          aria-label={translate('Action.SelectProduct', { productName: pass.name })}
        />
      </TableCell>

      <TableCell className='max-width-0'>
        <NextLink
          href={{ pathname: configureUrl, query: { from: FROM_SHOP_FREE_TRIALS } }}
          as={configureUrl}
          className='flex items-center min-width-0 gap-small content-inherit no-underline hover:underline'>
          <Avatar variant='rounded' className='radius-circle' alt={pass.name}>
            <Thumbnail2d
              targetId={pass.gamePassId}
              type={ThumbnailTypes.gamePassIcon}
              returnPolicy={ReturnPolicy.PlaceHolder}
              alt=''
            />
          </Avatar>
          <div className='flex flex-col min-width-0'>
            <span className='text-body-medium text-no-wrap text-truncate-end'>{pass.name}</span>
            <span className='text-body-small content-muted'>
              {translateWithNamespace(TranslationNamespace.PersonalizedShop, 'Label.ID', {
                id: pass.gamePassId.toString(),
              })}
            </span>
          </div>
        </NextLink>
      </TableCell>

      <TableCell>
        <StatusBadge
          label={pass.isTrialEnabled ? translate('Label.Enabled') : translate('Label.Disabled')}
          variant={pass.isTrialEnabled ? 'Standard' : 'Warning'}
        />
      </TableCell>

      {showTrialsStarted && (
        <TableCell>
          <span className='text-body-medium'>{TRIALS_STARTED_PLACEHOLDER}</span>
        </TableCell>
      )}

      {metrics && (
        <>
          <TableCell>
            <RevenueCellContent
              revenue={
                metrics.creatorRevenue.isError
                  ? undefined
                  : (metrics.creatorRevenue.data.get(pass.gamePassId) ?? 0)
              }
              isLoading={metrics.creatorRevenue.isLoading}
            />
          </TableCell>
          <TableCell>
            <MetricCellContent
              metric={metrics.redemptions}
              gamePassId={pass.gamePassId}
              formatValue={numberFormatter.format}
              missingValue={0}
            />
          </TableCell>
          <TableCell>
            <MetricCellContent
              metric={metrics.conversionRate}
              gamePassId={pass.gamePassId}
              formatValue={rateFormatter.format}
            />
          </TableCell>
          <TableCell>
            <MetricCellContent
              metric={metrics.purchaseRate}
              gamePassId={pass.gamePassId}
              formatValue={rateFormatter.format}
            />
          </TableCell>
        </>
      )}

      {showRevenue && (
        <TableCell>
          <RevenueCellContent revenue={pass.revenueLast30Days} isLoading={isRevenueLoading} />
        </TableCell>
      )}
    </TableRow>
  );
}

export default memo(FreeTrialsTableRow);
