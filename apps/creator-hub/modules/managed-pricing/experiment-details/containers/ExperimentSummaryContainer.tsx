import {
  type Locale,
  useLocalization,
  useTranslationWithNamespace,
  type UseTranslationWithNamespaceResult,
} from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { pluralize } from '@modules/monetization-shared/pluralize';
import ManagedPricingCard from '../../common/ManagedPricingCard';
import { useGetExperimentSummary } from '../../queries/useGetExperimentSummary';
import type { ManagedPricingEvent } from '../../types';
import { useUpcomingExperimentProducts } from '../hooks/useUpcomingExperimentProducts';
import styles from './ExperimentSummaryContainer.module.css';

type Props = Omit<ManagedPricingEvent, 'eventReferenceId'> & {
  universeId: number;
  experimentId: string;
};

const EMPTY_VALUE_PLACEHOLDER = '—';

// Mirrors `MAX_DISPLAYED_COUNT` in monetization-shared/table-v1/TableControls so the
// summary cards clamp to "999+" the same way the tables on this page do.
const MAX_DISPLAYED_COUNT = 999;

function formatMicrosToPercent(micros: number, locale?: Locale | null) {
  // 1. Convert micros to a base decimal (e.g., 101000 -> 0.101)
  const decimalValue = micros / 1_000_000;

  // 2. Set up the formatter
  const formatter = new Intl.NumberFormat(locale ?? undefined, {
    style: 'percent',
    signDisplay: 'never', // Never show the sign
    minimumFractionDigits: 1, // Ensures at least 1 decimal place (e.g., 10.1%)
    maximumFractionDigits: 1, // Prevents it from going beyond 1 decimal place
  });

  // 3. Format and return
  return formatter.format(decimalValue);
}

function formatItemCount(
  count: number,
  translate: UseTranslationWithNamespaceResult<TranslationNamespace.ManagedPricing>['translate'],
) {
  if (count > MAX_DISPLAYED_COUNT) {
    return translate('Label.ItemCountPlural', {
      count: `${MAX_DISPLAYED_COUNT}+`,
    });
  }
  return pluralize(
    count,
    translate('Label.ItemCountSingle', {
      count: count.toString(),
    }),
    translate('Label.ItemCountPlural', {
      count: count.toString(),
    }),
  );
}

/**
 * Renders the single product-count card for `Upcoming` events. The PEA summary
 * does not yet carry a breakdown for upcoming experiments and PCA does not
 * populate `totalProductCount` either, so the count is sourced from the same
 * managed-products list that backs `UpcomingProductDetailsTableContainer` —
 * keeping the summary in sync with the table rendered below it.
 */
function UpcomingProductCountCard({ universeId }: { universeId: number }) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ManagedPricing);
  const { products, isAllProductsLoaded } = useUpcomingExperimentProducts({ universeId });

  return (
    <ManagedPricingCard
      label={translate('Label.ProductsToBeTested')}
      content={formatItemCount(products.length, translate)}
      loading={!isAllProductsLoaded}
      className='grow-1 text-no-wrap min-width-[180px]'
    />
  );
}

function ExperimentSummaryContainer({
  universeId,
  status,
  totalProductCount,
  experimentId,
}: Props) {
  const locale = useLocalization().locale ?? undefined;
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ManagedPricing);

  // Upcoming events do not have an experiment entity yet, so skip the PEA fetch
  // entirely for that state — the Upcoming card sources its count from the
  // managed-products list instead.
  const { data: summary, isLoading: isLoadingSummary } = useGetExperimentSummary(
    { universeId, experimentId },
    { enabled: status !== 'Upcoming' },
  );

  // Total product count is sourced from the PCA event when available (it carries
  // the planned/active set); fall back to summing the PEA breakdown for completed
  // experiments where PCA may not have populated it.
  const breakdown = summary?.priceChangeBreakdown ?? null;
  const breakdownTotal = breakdown
    ? breakdown.increased + breakdown.decreased + breakdown.noChange
    : 0;
  const productCount = totalProductCount ?? breakdownTotal;

  const formatCount = (count: number) => formatItemCount(count, translate);

  const experimentPopulationInMicroUnits = summary?.experimentPopulationInMicroUnits;
  const testPopulationPercent = experimentPopulationInMicroUnits
    ? formatMicrosToPercent(experimentPopulationInMicroUnits, locale)
    : null;

  // Only show impact projection if it's available and positive.
  const projectedRevenueLiftMicros = summary?.projectedRevenueLift;
  const projectedRevenueImpactCard: React.ComponentProps<typeof ManagedPricingCard> | null =
    projectedRevenueLiftMicros != null && projectedRevenueLiftMicros > 0
      ? {
          label: translate('Label.ProjectedRevenueImpact'),
          content: translate('Label.ProjectedRevenueIncrease', {
            percentage: formatMicrosToPercent(projectedRevenueLiftMicros, locale),
          }),
          tooltip: translate('Description.ProjectedRevenueImpact'),
          className: styles.projectedRevenueImpactCard,
        }
      : null;

  if (status === 'Upcoming') {
    return (
      <div className='flex flex-col gap-large medium:flex-row medium:max-width-[200px]'>
        <UpcomingProductCountCard universeId={universeId} />
      </div>
    );
  }

  if (status === 'Cancelled' || status === 'Failed' || status === 'Rescheduled') {
    // Cancelled/Failed/Rescheduled events may never populate totalProductCount on the PCA side
    // (e.g. cancelled before any product ran). Distinguish unknown (null) from
    // legitimately zero so the card shows '—' rather than misreporting "0 items".
    const statCards: React.ComponentProps<typeof ManagedPricingCard>[] = [];
    if (projectedRevenueImpactCard) {
      statCards.push(projectedRevenueImpactCard);
    }

    statCards.push({
      label: translate('Label.ProductsTested'),
      content: totalProductCount != null ? formatCount(totalProductCount) : EMPTY_VALUE_PLACEHOLDER,
    });

    return (
      <div className='flex flex-col gap-large medium:flex-row medium:wrap'>
        {statCards.map((card) => (
          <ManagedPricingCard
            key={card.label}
            label={card.label}
            content={card.content}
            tooltip={card.tooltip}
            loading={isLoadingSummary}
            className='width-full text-no-wrap min-width-[180px] medium:shrink-0 medium:width-fit'
          />
        ))}
      </div>
    );
  }

  if (status === 'Active') {
    const statCards: React.ComponentProps<typeof ManagedPricingCard>[] = [];
    if (projectedRevenueImpactCard) {
      statCards.push(projectedRevenueImpactCard);
    }

    statCards.push({
      label: translate('Label.ProductsInTest'),
      content: formatCount(productCount),
    });

    // Hide the test population card if it's not available.
    if (testPopulationPercent) {
      statCards.push({
        label: translate('Label.TestPopulation'),
        content: testPopulationPercent,
      });
    }

    return (
      <div className='flex flex-col gap-large medium:flex-row medium:wrap'>
        {statCards.map((card) => (
          <ManagedPricingCard
            key={card.label}
            label={card.label}
            content={card.content}
            tooltip={card.tooltip}
            loading={isLoadingSummary}
            className='width-full text-no-wrap min-width-[180px] medium:shrink-0 medium:width-fit'
          />
        ))}
      </div>
    );
  }

  // Completed
  const revenueLiftMicros = summary?.revenueLiftInMicroUnits;
  const statCards: React.ComponentProps<typeof ManagedPricingCard>[] = [];

  // Only show realized revenue impact on Completed tests if holdout is positive and prices changed.
  // This is to account for price revert completions.
  const showRevenueImpact =
    !!revenueLiftMicros &&
    revenueLiftMicros > 0 &&
    ((breakdown?.increased ?? 0) > 0 || (breakdown?.decreased ?? 0) > 0);

  if (showRevenueImpact) {
    statCards.push({
      label: translate('Label.RevenueImpact'),
      content: formatMicrosToPercent(revenueLiftMicros, locale),
      tooltip: translate('Description.OverallRevenueImpact'),
    });
  }

  statCards.push(
    {
      label: translate('Label.PriceIncrease'),
      content: formatCount(breakdown?.increased ?? 0),
    },
    {
      label: translate('Label.PriceDecrease'),
      content: formatCount(breakdown?.decreased ?? 0),
    },
    {
      label: translate('Label.NoChangeInPrice'),
      content: formatCount(breakdown?.noChange ?? 0),
    },
  );

  statCards.push({
    label: translate('Label.ProductsTested'),
    content: formatCount(productCount),
  });

  if (testPopulationPercent) {
    statCards.push({
      label: translate('Label.TestPopulation'),
      content: testPopulationPercent,
    });
  }

  return (
    <div className={styles.fullSummaryGrid}>
      {statCards.map((card) => (
        <ManagedPricingCard
          key={card.label}
          label={card.label}
          content={card.content}
          tooltip={card.tooltip}
          loading={isLoadingSummary}
          className={card.className ?? 'text-no-wrap'}
        />
      ))}
    </div>
  );
}

export default ExperimentSummaryContainer;
