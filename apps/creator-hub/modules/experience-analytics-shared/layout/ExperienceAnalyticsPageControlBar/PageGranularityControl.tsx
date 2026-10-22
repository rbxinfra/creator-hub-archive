'use memo';

import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { FoundationLikeMultiSelect } from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidArrayEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import granularityLabels from '../../constants/granularityLabels';
import { useAnalyticsCurrentGranularityBundle } from '../../context/AnalyticsCurrentGranularityProvider';
import type RAQIV2ChartContext from '../../types/RAQIV2ChartContext';
import type { PageGranularityOption } from '../../utils/getPageGranularityOptions';
import { UIGranularities } from '../../utils/seriesGranularities';
import useAnalyticsPageControlBarStyles from './ExperienceAnalyticsPageControlBar.styles';

const millisecondsPerHour = 60 * 60 * 1000;
const millisecondsPerDay = 24 * millisecondsPerHour;
const millisecondsPerMinute = 60 * 1000;

const formatDuration = (durationMs: number, locale: string) => {
  const hours = durationMs / millisecondsPerHour;
  if (durationMs >= millisecondsPerDay && durationMs % millisecondsPerDay === 0) {
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'long',
    }).format(durationMs / millisecondsPerDay);
  }
  if (hours >= 1 && Number.isInteger(hours)) {
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'hour',
      unitDisplay: 'long',
    }).format(hours);
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'long',
  }).format(durationMs / millisecondsPerMinute);
};

type PageGranularityControlProps = {
  options: PageGranularityOption[];
  chartContext?: RAQIV2ChartContext;
};

const PageGranularityControl: FC<PageGranularityControlProps> = ({ options, chartContext }) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const { granularity: currentGranularityFromBundle, onChangeGranularity } =
    useAnalyticsCurrentGranularityBundle();
  const currentGranularity = chartContext?.granularity ?? currentGranularityFromBundle;
  const {
    classes: { foundationControlBarSelector },
  } = useAnalyticsPageControlBarStyles();

  const granularityMenuItems = useMemo(
    () =>
      options.map(({ granularity, ...opt }) => {
        const label = translate(granularityLabels[granularity]);

        if (!opt.isAllowed) {
          let description: string | undefined;
          if (opt.messageKey) {
            description = translate(opt.messageKey);
          } else if (opt.unavailableReason?.type === 'constraints') {
            const conditions = opt.unavailableReason.rules.map((rule) => {
              if (rule.type === 'freshness') {
                return tPendingTranslation(
                  'ranges starting within the last {days} days',
                  'Availability condition for an interval constrained by data freshness.',
                  translationKey(
                    'Description.Granularity.FreshnessCondition',
                    TranslationNamespace.Analytics,
                  ),
                  {
                    days: new Intl.NumberFormat(locale ?? undefined).format(rule.startWithinDays),
                  },
                );
              }
              if (rule.minDurationMs != null && rule.maxDurationMs != null) {
                return tPendingTranslation(
                  'ranges between {minimum} and {maximum}',
                  'Availability condition for a range constrained by both minimum and maximum duration.',
                  translationKey(
                    'Description.Granularity.DurationRangeCondition',
                    TranslationNamespace.Analytics,
                  ),
                  {
                    minimum: formatDuration(rule.minDurationMs, locale ?? undefined),
                    maximum: formatDuration(rule.maxDurationMs, locale ?? undefined),
                  },
                );
              }
              if (rule.maxDurationMs != null) {
                return tPendingTranslation(
                  'ranges of {duration} or less',
                  'Availability condition for a maximum range duration.',
                  translationKey(
                    'Description.Granularity.MaximumDurationCondition',
                    TranslationNamespace.Analytics,
                  ),
                  { duration: formatDuration(rule.maxDurationMs, locale ?? undefined) },
                );
              }
              if (rule.minDurationMs != null) {
                return tPendingTranslation(
                  'ranges of {duration} or more',
                  'Availability condition for a minimum range duration.',
                  translationKey(
                    'Description.Granularity.MinimumDurationCondition',
                    TranslationNamespace.Analytics,
                  ),
                  { duration: formatDuration(rule.minDurationMs, locale ?? undefined) },
                );
              }
              return undefined;
            });
            const describedConditions = conditions.filter((condition) => condition != null);
            if (describedConditions.length > 0) {
              description = tPendingTranslation(
                'This interval is available for {conditions}.',
                'Description explaining the conditions under which a disabled time interval is available.',
                translationKey(
                  'Description.Granularity.ConstraintConditions',
                  TranslationNamespace.Analytics,
                ),
                {
                  conditions: new Intl.ListFormat(locale ?? undefined, {
                    type: 'disjunction',
                  }).format(describedConditions),
                },
              );
            }
          }
          return (
            <MenuItem
              key={granularity}
              value={granularity}
              title={label}
              description={description}
              disabled
            />
          );
        }

        const description = opt.isPartial
          ? tPendingTranslation(
              'Some charts on this page do not support this time interval.',
              'Description on granularity options that only apply to some charts',
              translationKey(
                'Description.PartialGranularitySupport',
                TranslationNamespace.Analytics,
              ),
            )
          : undefined;
        return (
          <MenuItem key={granularity} value={granularity} title={label} description={description} />
        );
      }),
    [locale, options, translate, tPendingTranslation],
  );

  const onGranularityChangeEvent = useCallback(
    (nextValues: string[]) => {
      const currentGranularityValue: string = currentGranularity;
      const newGranularity = nextValues
        .toReversed()
        .find((value) => value !== currentGranularityValue);
      if (newGranularity && isValidArrayEnumValue(UIGranularities, newGranularity)) {
        onChangeGranularity(newGranularity);
      }
    },
    [currentGranularity, onChangeGranularity],
  );

  const selectorLabel = translate(
    translationKey('Label.Granularity', TranslationNamespace.Analytics),
  );

  const formatGranularityValue = useCallback(
    ([value]: string[]) =>
      isValidArrayEnumValue(UIGranularities, value) ? translate(granularityLabels[value]) : '',
    [translate],
  );

  return (
    <Grid item>
      <FoundationLikeMultiSelect
        className={foundationControlBarSelector}
        label={selectorLabel}
        size='Medium'
        placeholder={selectorLabel}
        value={[currentGranularity]}
        onValueChange={onGranularityChangeEvent}
        formatValue={formatGranularityValue}>
        <Menu>
          <MenuSection>{granularityMenuItems}</MenuSection>
        </Menu>
      </FoundationLikeMultiSelect>
    </Grid>
  );
};

export default PageGranularityControl;
