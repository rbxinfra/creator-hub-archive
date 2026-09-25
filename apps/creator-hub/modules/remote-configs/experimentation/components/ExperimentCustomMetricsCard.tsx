import type { FunctionComponent } from 'react';
import { Badge, Divider, Icon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory } from '../types/CustomMetric';
import { getDisplayableFilters } from '../utils/customMetricOptions';
import useCustomMetricBadges from './useCustomMetricBadges';
import type { CustomMetricDrawerLabels } from './useCustomMetricDrawerLabels';
import useCustomMetricDrawerLabels from './useCustomMetricDrawerLabels';

type ExperimentCustomMetricsCardProps = {
  // The custom metrics configured for the experiment, reconstructed from the
  // read-side `metricConfiguration` (creator-experience-config #815).
  customMetrics: CustomMetric[];
};

// A single labelled fact on a metric ("Source: Custom", "Calculation: …"). The
// `key` is a stable, per-metric-unique identifier for the React list key.
type MetricInfoItem = { key: string; label: string; value: string };

// The subset of metric-vocabulary labels this read-only card needs. Sourced from
// the shared custom-metric label maps (the same copy the create/edit drawer uses)
// so the detail view and the builder never drift.
type MetricInfoLabels = Pick<
  CustomMetricDrawerLabels,
  'sourceLabel' | 'categoryLabel' | 'primaryLabel' | 'calculationLabel' | 'calculationOption'
>;

/**
 * The ordered "Source / <primary selection> / Calculation" facts shown under a
 * custom metric's name. Pure so it stays unit-testable — the label maps are
 * injected rather than resolved here. Primary selections with no value chosen
 * (progressive-fill metrics) and a missing calculation are omitted.
 */
export const buildCustomMetricInfoItems = (
  metric: CustomMetric,
  labels: MetricInfoLabels,
): MetricInfoItem[] => {
  const items: MetricInfoItem[] = [
    { key: 'source', label: labels.sourceLabel, value: labels.categoryLabel[metric.category] },
  ];

  switch (metric.category) {
    case CustomMetricCategory.Economy:
      if (metric.currency) {
        items.push({
          key: 'currency',
          label: labels.primaryLabel.currency,
          value: metric.currency,
        });
      }
      break;
    case CustomMetricCategory.Funnel:
      if (metric.funnel) {
        items.push({ key: 'funnel', label: labels.primaryLabel.funnel, value: metric.funnel });
      }
      if (metric.funnelStep) {
        items.push({
          key: 'funnelStep',
          label: labels.primaryLabel.funnelStep,
          value: metric.funnelStep,
        });
      }
      break;
    case CustomMetricCategory.Custom:
      if (metric.customEvent) {
        items.push({
          key: 'customEvent',
          label: labels.primaryLabel.customEvent,
          value: metric.customEvent,
        });
      }
      break;
    default: {
      const exhaustiveCheck: never = metric;
      throw new Error(`Unhandled custom metric category: ${String(exhaustiveCheck)}`);
    }
  }

  if (metric.calculation) {
    items.push({
      key: 'calculation',
      label: labels.calculationLabel,
      value: labels.calculationOption[metric.calculation],
    });
  }

  return items;
};

/**
 * Read-only "Custom metrics" card shown on the experiment details page when the
 * experiment was configured with the `Custom` metric set. For each custom metric
 * it renders the metric name, its source/primary-selection/calculation facts, and
 * its dimension filters as chips — mirroring the create-flow
 * {@link CustomMetricsCard} without any editing affordances.
 *
 * Presentational only: it takes the already-reconstructed metrics and does not
 * gate itself (the flag + template-type gating lives in the consuming details
 * tab).
 */
const ExperimentCustomMetricsCard: FunctionComponent<ExperimentCustomMetricsCardProps> = ({
  customMetrics,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { dimensionValueLabel } = useCustomMetricBadges();
  const { sourceLabel, categoryLabel, primaryLabel, calculationLabel, calculationOption } =
    useCustomMetricDrawerLabels();

  const title = tPendingTranslation(
    'Custom metrics',
    'Heading for the custom metrics panel in the experiment create flow.',
    translationKey(
      'Title.ExperimentCreation.CustomMetrics',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const infoTooltip = tPendingTranslation(
    'The custom metrics configured for this experiment.',
    'Tooltip on the info icon next to the custom metrics heading on the experiment details page.',
    translationKey(
      'Message.ExperimentDetails.CustomMetricsInfo',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const filtersLabel = tPendingTranslation(
    'Filters',
    'Heading for the optional filters section of the custom metric drawer.',
    translationKey(
      'Label.ExperimentCreation.CustomMetricFilters',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  // Formats a field label with its trailing colon ("Source" -> "Source:") as a
  // single translated string so the separator is owned by translators and never
  // hardcoded as JSX text.
  const fieldLabel = (label: string): string =>
    tPendingTranslation(
      '{label}:',
      'A custom metric field label followed by a colon, shown before its value on the experiment details page.',
      translationKey(
        'Label.ExperimentDetails.CustomMetricFieldLabel',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
      { label },
    );

  const infoLabels: MetricInfoLabels = {
    sourceLabel,
    categoryLabel,
    primaryLabel,
    calculationLabel,
    calculationOption,
  };

  return (
    <section
      data-testid='experiment-custom-metrics-card'
      className='flex flex-col gap-large radius-large bg-surface-100 stroke-thin stroke-default padding-xxlarge'>
      <div className='flex flex-row items-center gap-xsmall'>
        <h3 className='text-label-medium content-muted margin-none'>{title}</h3>
        <Tooltip title={infoTooltip} position='top-center'>
          <TooltipTrigger asChild>
            <span className='inline-flex content-muted cursor-help' aria-label={infoTooltip}>
              <Icon name='icon-regular-circle-i' aria-hidden />
            </span>
          </TooltipTrigger>
        </Tooltip>
      </div>

      <div className='flex flex-col'>
        {customMetrics.map((metric, index) => {
          const displayableFilters = getDisplayableFilters(metric);
          return (
            <div key={metric.id} className='flex flex-col'>
              {index > 0 && <Divider />}
              <div className='flex flex-col gap-small padding-y-medium padding-left-xlarge'>
                <span className='text-title-medium content-emphasis'>{metric.name}</span>
                <div className='flex flex-row items-baseline [flex-wrap:wrap] gap-large'>
                  {buildCustomMetricInfoItems(metric, infoLabels).map((item) => (
                    <span key={item.key} className='inline-flex items-baseline gap-xxsmall'>
                      <span className='text-label-medium content-default'>
                        {fieldLabel(item.label)}
                      </span>
                      <span className='text-body-medium content-default'>{item.value}</span>
                    </span>
                  ))}
                </div>
                {displayableFilters.length > 0 && (
                  <div className='flex flex-row items-center [flex-wrap:wrap] gap-xsmall'>
                    <span className='text-label-medium content-default'>{filtersLabel}</span>
                    {displayableFilters.map((filter) => (
                      <Badge
                        // A dimension appears at most once per metric, so it is a
                        // stable, unique key across the filter chips.
                        key={filter.dimension}
                        variant='Neutral'
                        label={dimensionValueLabel(filter.dimension, filter.values)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ExperimentCustomMetricsCard;
