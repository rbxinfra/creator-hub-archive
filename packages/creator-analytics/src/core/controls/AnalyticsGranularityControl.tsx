import React, { type FC, useCallback, useMemo } from 'react';
import { useAnalyticsSurfaceState } from '../state/AnalyticsSurfaceStateScope';
import {
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
  type PendingTranslationFormatter,
} from '../types/metadata';
import type { AnalyticsGranularity } from '../types/protocol';
import type { CorePageGranularityOption } from '../utils/granularity';
import { UI_GRANULARITIES } from '../utils/seriesGranularities';
import { GRANULARITY_LABEL_DESCRIPTORS } from './calendarDateUtils';
import { FoundationLikeMultiSelect } from './FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from './FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import { useControlTranslation, normalizeControlLocale } from './useControlTranslation';

const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_HOUR = 3_600_000;
const MILLISECONDS_PER_DAY = 86_400_000;

export const formatGranularityConstraintDuration = (
  durationMs: number,
  locale?: string,
): string => {
  const hours = durationMs / MILLISECONDS_PER_HOUR;
  if (durationMs >= MILLISECONDS_PER_DAY && durationMs % MILLISECONDS_PER_DAY === 0) {
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'long',
    }).format(durationMs / MILLISECONDS_PER_DAY);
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
  }).format(durationMs / MILLISECONDS_PER_MINUTE);
};

export type CoreGranularityControlOption = CorePageGranularityOption;

const isUiGranularity = (value: string | undefined): value is AnalyticsGranularity =>
  value !== undefined && UI_GRANULARITIES.some((item) => item === value);

export type AnalyticsGranularityControlProps = {
  readonly options: readonly CoreGranularityControlOption[];
  readonly granularity: AnalyticsGranularity;
  readonly onChangeGranularity: (granularity: AnalyticsGranularity) => void;
  readonly locale?: string;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
  readonly translatePending?: PendingTranslationFormatter;
  readonly className?: string;
  readonly minMenuWidth?: number;
};

export const AnalyticsGranularityControl: FC<AnalyticsGranularityControlProps> = ({
  options,
  granularity: currentGranularity,
  onChangeGranularity,
  locale: localeProp,
  translateLabel,
  translatePending: translatePendingProp,
  className,
  minMenuWidth,
}) => {
  const {
    translate,
    locale: hostLocale,
    tPendingTranslation,
  } = useControlTranslation(translateLabel, translatePendingProp);
  const locale = normalizeControlLocale(localeProp ?? hostLocale);

  const granularityMenuItems = useMemo(
    () =>
      options.map((opt) => {
        const { granularity } = opt;
        const label = translate(GRANULARITY_LABEL_DESCRIPTORS[granularity]);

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
                  {
                    key: 'Description.Granularity.FreshnessCondition',
                    namespace: 'CreatorDashboard.Analytics',
                  },
                  {
                    days: new Intl.NumberFormat(locale ?? undefined).format(rule.startWithinDays),
                  },
                );
              }
              if (rule.minDurationMs != null && rule.maxDurationMs != null) {
                return tPendingTranslation(
                  'ranges between {minimum} and {maximum}',
                  'Availability condition for a range constrained by both minimum and maximum duration.',
                  {
                    key: 'Description.Granularity.DurationRangeCondition',
                    namespace: 'CreatorDashboard.Analytics',
                  },
                  {
                    minimum: formatGranularityConstraintDuration(
                      rule.minDurationMs,
                      locale ?? undefined,
                    ),
                    maximum: formatGranularityConstraintDuration(
                      rule.maxDurationMs,
                      locale ?? undefined,
                    ),
                  },
                );
              }
              if (rule.maxDurationMs != null) {
                return tPendingTranslation(
                  'ranges of {duration} or less',
                  'Availability condition for a maximum range duration.',
                  {
                    key: 'Description.Granularity.MaximumDurationCondition',
                    namespace: 'CreatorDashboard.Analytics',
                  },
                  {
                    duration: formatGranularityConstraintDuration(
                      rule.maxDurationMs,
                      locale ?? undefined,
                    ),
                  },
                );
              }
              if (rule.minDurationMs != null) {
                return tPendingTranslation(
                  'ranges of {duration} or more',
                  'Availability condition for a minimum range duration.',
                  {
                    key: 'Description.Granularity.MinimumDurationCondition',
                    namespace: 'CreatorDashboard.Analytics',
                  },
                  {
                    duration: formatGranularityConstraintDuration(
                      rule.minDurationMs,
                      locale ?? undefined,
                    ),
                  },
                );
              }
              return undefined;
            });
            const describedConditions = conditions.filter(
              (condition): condition is string => condition != null,
            );
            if (describedConditions.length > 0) {
              description = tPendingTranslation(
                'This interval is available for {conditions}.',
                'Description explaining the conditions under which a disabled time interval is available.',
                {
                  key: 'Description.Granularity.ConstraintConditions',
                  namespace: 'CreatorDashboard.Analytics',
                },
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
              {
                key: 'Description.PartialGranularitySupport',
                namespace: 'CreatorDashboard.Analytics',
              },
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
      if (isUiGranularity(newGranularity)) {
        onChangeGranularity(newGranularity);
      }
    },
    [currentGranularity, onChangeGranularity],
  );

  const selectorLabel = translate({ key: 'Label.Granularity', namespace: ANALYTICS_NAMESPACE });

  const formatGranularityValue = useCallback(
    ([value]: string[]) =>
      isUiGranularity(value) ? translate(GRANULARITY_LABEL_DESCRIPTORS[value]) : '',
    [translate],
  );

  const selectedValueArray = useMemo(() => [currentGranularity], [currentGranularity]);

  return (
    <FoundationLikeMultiSelect
      className={className}
      minMenuWidth={minMenuWidth}
      label={selectorLabel}
      size='Medium'
      placeholder={selectorLabel}
      value={selectedValueArray}
      onValueChange={onGranularityChangeEvent}
      formatValue={formatGranularityValue}>
      <Menu>
        <MenuSection>{granularityMenuItems}</MenuSection>
      </Menu>
    </FoundationLikeMultiSelect>
  );
};

export const AnalyticsSurfaceGranularityControl: FC<{
  readonly options: readonly CoreGranularityControlOption[];
  readonly className?: string;
  readonly minMenuWidth?: number;
}> = (props) => {
  const { granularity, setGranularity } = useAnalyticsSurfaceState();
  return (
    <AnalyticsGranularityControl
      {...props}
      granularity={granularity}
      onChangeGranularity={setGranularity}
    />
  );
};
