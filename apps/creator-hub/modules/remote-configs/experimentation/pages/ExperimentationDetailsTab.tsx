import type { FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import {
  ChartAbnormalStatus,
  SingleChartCardContainer,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import { useFlag } from '@rbx/flags';
import type { Locale } from '@rbx/intl';
import { useTranslation } from '@rbx/intl';
import { Grid, makeStyles } from '@rbx/ui';
import {
  isExperimentTargetingEnabled as isExperimentTargetingEnabledFlag,
  isExperimentationTemplatesEnabled as isExperimentationTemplatesEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import type { TranslationKey } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import GenericSummaryCard from '@modules/charts-generic/cards/summaryCards/GenericSummaryCard';
import { ChartType, type GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import useLocale from '@modules/charts-generic/context/useLocale';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import { AnalyticsComponent } from '@modules/experience-analytics-shared/components/RAQIV2/layout/creatorHubConfiguredComponents';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import type { AnalyticsSummaryCardConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedSummaryCardConfig';
import { RAQIV2SummaryCardType } from '@modules/experience-analytics-shared/constants/RAQIV2SummaryCardType';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatUtcDate } from '@modules/miscellaneous/utils/dateUtils';
import {
  ExperimentProductType,
  ExperimentState,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import Section from '../../components/Section';
import TargetingCriteriaChips from '../../components/TargetingCriteriaChips';
import {
  getExperimentRunningDays,
  getExperimentStartedTime,
  getExperimentTargetingConfigKey,
  hasExperimentStarted,
} from '../../utils/experimentProperties';
import {
  apiRpnTokensToRpnRuleTokens,
  hasTargetingCriteriaTokens,
} from '../../utils/experimentTargetingTransforms';
import getExperimentTimeSpec from '../../utils/experimentTimeSpec';
import { getRpnTokenChipSegments } from '../../utils/getRpnTokenChipSegments';
import { detailsTabRules, evaluateBannerRules } from '../banners/bannerRules';
import BannerStack from '../banners/BannerStack';
import useResultsBannerFacts from '../banners/useResultsBannerFacts';
import ExperimentCustomMetricsCard from '../components/ExperimentCustomMetricsCard';
import ExperimentStartedTime from '../components/ExperimentStartedTime';
import VariantTableForMatchmaking from '../components/VariantTableForMatchmaking';
import VariantsTable from '../configs/VariantsTable';
import useBaselinePublishedConfigEntry from '../hooks/useBaselinePublishedConfigEntry';
import useExperiment from '../hooks/useExperiment';
import useExperimentDetailCustomMetrics from '../hooks/useExperimentDetailCustomMetrics';
import { MetricTemplateType } from '../types/MetricTemplateType';
import { METRIC_SET_LABEL_TRANSLATION_KEYS } from '../utils/metricSetOptions';

type ExperimentationDetailsTabProps = {
  experimentId: string;
};

type ExperimentDetailCard = {
  label: React.ComponentProps<typeof GenericSummaryCard>['label'];
  value: React.ComponentProps<typeof GenericSummaryCard>['value'];
  caption?: React.ComponentProps<typeof GenericSummaryCard>['caption'];
} & GenericChartState;

const totalEnrollmentCardConfig = {
  type: AnalyticsComponentType.SummaryCard,
  cardType: RAQIV2SummaryCardType.Metric,
  metric: RAQIV2Metric.UsersInExperiment,
  summaryType: {
    type: RAQIV2SummaryType.Total,
  },
  label: {
    key: translationKey(
      'Title.SummaryCard.TotalEnrollment',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    type: 'simple',
  },
  overrides: {
    granularity: {
      override: RAQIV2MetricGranularity.None,
    },
    timeSpec: {
      override: {
        snapGranularity: RAQIV2MetricGranularity.OneDay,
      },
    },
  },
} as const satisfies AnalyticsSummaryCardConfig;

const enrollmentBarChartConfig = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.SummaryCard.TotalEnrollment',
    TranslationNamespace.UniverseConfigAndExperimentation,
  ),
  chartType: ChartType.Bar,
  labelDataAsPercent: false,
  summarySpec: {
    totalSummaryTypes: [
      {
        type: RAQIV2SummaryType.Total,
      },
    ],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
  metric: RAQIV2Metric.UsersInExperiment,
  overrides: {
    granularity: {
      override: RAQIV2MetricGranularity.None,
    },
    timeSpec: {
      override: {
        snapGranularity: RAQIV2MetricGranularity.OneDay,
      },
    },
    breakdown: {
      override: [RAQIV2Dimension.ExperimentVariant],
    },
  },
  chartHeight: 130,
} as const satisfies ChartConfig;

const enrollmentColumnChartConfig = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.Chart.DailyEnrollment',
    TranslationNamespace.UniverseConfigAndExperimentation,
  ),
  chartType: ChartType.Column,
  stacking: false,
  summarySpec: {
    totalSummaryTypes: [],
    perBreakdownSummaryTypes: [
      {
        type: RAQIV2SummaryType.Total,
      },
    ],
    aggregatedBreakdownSummaryTypes: [],
  },
  metric: RAQIV2Metric.UsersInExperiment,
  overrides: {
    granularity: {
      override: RAQIV2MetricGranularity.OneDay,
    },
    breakdown: {
      override: [RAQIV2Dimension.ExperimentVariant],
    },
  },
  hideTotalSeriesBecauseAllBreakdownsAreUniformlyPositiveOrNegative: true,
  comparison: { chip: false },
  chartHeight: 200,
} as const satisfies ChartConfig;

enum DetailCardKey {
  NumberOfVariants = 'number_of_variants',
  ConfigKey = 'config_key',
  PercentRollout = 'percent_rollout',
  StartDate = 'start_date',
}

const orderedDetailCardKeys = [
  DetailCardKey.StartDate,
  DetailCardKey.NumberOfVariants,
  DetailCardKey.ConfigKey,
  DetailCardKey.PercentRollout,
] as const;

const detailCardInfo: Record<
  DetailCardKey,
  {
    labelKey: TranslationKey;
    getValue: ({
      experiment,
      locale,
    }: {
      experiment?: ValidExperiment;
      locale: Locale;
    }) => ExperimentDetailCard['value'];
    getCaption?: ({
      experiment,
    }: {
      experiment?: ValidExperiment;
    }) => ExperimentDetailCard['caption'];
    allowedExperimentTypes: ExperimentProductType[];
  }
> = {
  [DetailCardKey.NumberOfVariants]: {
    labelKey: translationKey(
      'Label.NumberofVariants',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    getValue: ({ experiment }) => experiment?.variants?.length?.toString() ?? 'N/A',
    allowedExperimentTypes: [ExperimentProductType.Configs, ExperimentProductType.Matchmaking],
  },
  [DetailCardKey.ConfigKey]: {
    labelKey: translationKey(
      'Label.ConfigKey',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    getValue: ({ experiment }) =>
      experiment ? getExperimentTargetingConfigKey(experiment) : 'N/A',
    allowedExperimentTypes: [ExperimentProductType.Configs],
  },
  [DetailCardKey.PercentRollout]: {
    labelKey: translationKey(
      'Label.PercentRollout',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    getValue: ({ experiment }) => (experiment ? `${experiment.exposurePercent}%` : 'N/A'),
    allowedExperimentTypes: [ExperimentProductType.Configs, ExperimentProductType.Matchmaking],
  },
  [DetailCardKey.StartDate]: {
    labelKey: translationKey(
      'Label.StartDate',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    // The UTC day, matching the UTC start time under it. Results are grouped by UTC day.
    getValue: ({ experiment, locale }) => {
      if (!experiment) {
        return 'N/A';
      }

      switch (experiment.state) {
        case ExperimentState.Scheduled:
          return formatUtcDate(experiment.scheduledTime, locale);
        case ExperimentState.Running:
        case ExperimentState.Completed:
        case ExperimentState.Cancelled:
          return formatUtcDate(experiment.startedTime, locale);
        case ExperimentState.Draft:
        case ExperimentState.Deleted:
          return 'N/A';
        default: {
          const exhaustiveCheck: never = experiment;
          throw new Error(`Unhandled experiment state: ${String(exhaustiveCheck)}`);
        }
      }
    },
    // Results are grouped by UTC day, so show the start time in UTC, with the local time on hover.
    getCaption: ({ experiment }) => {
      const startedTime = experiment && getExperimentStartedTime(experiment);
      return startedTime ? <ExperimentStartedTime startedTime={startedTime} /> : undefined;
    },
    allowedExperimentTypes: [ExperimentProductType.Configs, ExperimentProductType.Matchmaking],
  },
};

const useStyles = makeStyles()((theme) => {
  const gap = '24px';
  return {
    enrollmentStatsContainer: {
      gap,
      [theme.breakpoints.up('Medium')]: {
        flexWrap: 'nowrap',
      },
    },
    enrollmentSummaryCardsContainer: {
      gap,
      [theme.breakpoints.up('XSmall')]: {
        width: 'fit-content',
      },
      [theme.breakpoints.up('Medium')]: {
        flexDirection: 'column',
        width: 'auto',
        flexBasis: 'auto',
        flexGrow: 0,
        flexShrink: 0,
      },
    },
    enrollmentBarChartContainer: {
      minWidth: 0,
      flexGrow: 1,
      flexShrink: 1,
    },
  };
});

const ExperimentationDetailsTab: FC<ExperimentationDetailsTabProps> = ({
  experimentId,
}: ExperimentationDetailsTabProps) => {
  const {
    classes: {
      enrollmentStatsContainer,
      enrollmentSummaryCardsContainer,
      enrollmentBarChartContainer,
    },
  } = useStyles();
  const { id: universeId } = useUniverseResource();
  const { translate } = useTranslationWrapper(useTranslation());
  const translationDependencies = useRAQIV2TranslationDependencies();
  const locale: Locale = useLocale();
  const { ready: isExperimentTargetingFlagReady, value: isExperimentTargetingFlagValue } = useFlag(
    isExperimentTargetingEnabledFlag,
    { universeId },
  );
  const isExperimentTargetingEnabled =
    isExperimentTargetingFlagReady && (isExperimentTargetingFlagValue ?? false);
  const { ready: isExperimentationTemplatesFlagReady, value: isExperimentationTemplatesFlagValue } =
    useFlag(isExperimentationTemplatesEnabledFlag);
  const isExperimentationTemplatesEnabled =
    isExperimentationTemplatesFlagReady && (isExperimentationTemplatesFlagValue ?? false);
  const { experiment, ...experimentQueryState } = useExperiment({
    experimentId,
  });
  const configExperimentVariants =
    experiment?.experimentType === ExperimentProductType.Configs ? experiment.variants : undefined;
  const {
    baselinePublishedEntry,
    ruleOrdering,
    isLoading: isBaselineConfigLoading,
  } = useBaselinePublishedConfigEntry({
    variants: configExperimentVariants,
  });

  const generalDetails = useMemo(() => {
    const results: Array<ExperimentDetailCard & { key: string }> = orderedDetailCardKeys
      .filter((key) => {
        const { allowedExperimentTypes } = detailCardInfo[key];
        if (experiment && !allowedExperimentTypes.includes(experiment.experimentType)) {
          return false;
        }
        return true;
      })
      .map((key) => {
        const { labelKey, getValue, getCaption } = detailCardInfo[key];
        return {
          key,
          label: {
            labelText: translate(labelKey),
          },
          value: getValue({ experiment, locale }),
          caption: getCaption?.({ experiment }),
          ...experimentQueryState,
        };
      });

    if (!isExperimentationTemplatesEnabled) {
      return results;
    }

    // The variants are already listed below, so the variant count is redundant
    // here — surface the configured metric set instead, which is more useful at
    // a glance. Swap it into the same slot the variant count occupied. An
    // experiment with no set configured uses the default metrics. The label
    // keys are shared with the create-flow dropdown so they stay in sync.
    const metricSetCard: ExperimentDetailCard & { key: string } = {
      key: 'metric_set',
      label: {
        labelText: translate(
          translationKey(
            'Label.ExperimentCreation.MetricSet',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
      },
      value: translate(
        METRIC_SET_LABEL_TRANSLATION_KEYS[
          experiment?.metricTemplateType ?? MetricTemplateType.Default
        ],
      ),
      ...experimentQueryState,
    };

    const numberOfVariantsKey: string = DetailCardKey.NumberOfVariants;
    return results.map((card) => (card.key === numberOfVariantsKey ? metricSetCard : card));
  }, [experiment, experimentQueryState, locale, translate, isExperimentationTemplatesEnabled]);

  const targetingSummaryCard = useMemo(() => {
    const targetingCriteria = experiment?.targetingCriteria;
    if (
      !isExperimentTargetingEnabled ||
      experiment?.experimentType !== ExperimentProductType.Configs ||
      !targetingCriteria ||
      !hasTargetingCriteriaTokens(targetingCriteria)
    ) {
      return null;
    }

    const tokens = apiRpnTokensToRpnRuleTokens(targetingCriteria.rule?.tokens ?? []);
    const targetingSegments = getRpnTokenChipSegments(tokens, translationDependencies);
    if (targetingSegments.length === 0) {
      return null;
    }

    return (
      <GenericSummaryCard
        fitContentWidth
        fullHeight
        label={{
          labelText: translate(
            translationKey(
              'Label.Targeting',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          ),
        }}
        value={<TargetingCriteriaChips segments={targetingSegments} />}
        isDataLoading={false}
        isResponseFailed={false}
        isUserForbidden={false}
      />
    );
  }, [
    experiment?.experimentType,
    experiment?.targetingCriteria,
    isExperimentTargetingEnabled,
    translate,
    translationDependencies,
  ]);

  const chartContext: RAQIV2ChartContext = useMemo(() => {
    return {
      resource: {
        type: RAQIV2ChartResourceType.Universe,
        id: universeId,
      },
      timeSpec: getExperimentTimeSpec(experiment),
      granularity: RAQIV2MetricGranularity.OneDay,
      filter: [
        {
          dimension: RAQIV2Dimension.Experiment,
          values: [experimentId],
        },
      ],
      timeAxisBounds: 'disabled',
    };
  }, [universeId, experiment, experimentId]);

  const activeDaysSummaryCard = useMemo(() => {
    const label = {
      labelText: translate(
        translationKey(
          'Title.SummaryCard.DaysRunning',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    };
    const value =
      experiment && hasExperimentStarted(experiment.state)
        ? getExperimentRunningDays(experiment).toString()
        : 'N/A';
    return <GenericSummaryCard {...experimentQueryState} label={label} value={value} />;
  }, [experiment, experimentQueryState, translate]);

  const totalEnrollmentCard = useMemo(() => {
    if (experiment && hasExperimentStarted(experiment.state)) {
      return (
        <AnalyticsComponent
          config={totalEnrollmentCardConfig}
          chartContext={chartContext}
          onSelectChartRegion={null}
        />
      );
    }
    return (
      <GenericSummaryCard
        {...experimentQueryState}
        label={{
          labelText: translate(totalEnrollmentCardConfig.label.key),
        }}
        value='N/A'
      />
    );
  }, [chartContext, experiment, experimentQueryState, translate]);

  // chart placeholder is used when experiment hasn't started yet
  const createChartPlaceholer = useCallback(
    (chartConfig: ChartConfig) => {
      type EnrollmentChartAbnormalState = NonNullable<
        SingleChartCardContainerProps['abnormalState']
      >;

      let abnormalState: EnrollmentChartAbnormalState;
      if (experimentQueryState.isUserForbidden) {
        abnormalState = {
          status: ChartAbnormalStatus.NoAccess,
          description: translate(
            translationKey('Message.UserHasNoPermission', TranslationNamespace.Analytics),
          ),
        };
      } else if (experimentQueryState.isResponseFailed) {
        abnormalState = {
          status: ChartAbnormalStatus.Error,
          description: translate(
            translationKey('Message.RequestFailure', TranslationNamespace.Analytics),
          ),
        };
      } else if (experimentQueryState.isDataLoading) {
        abnormalState = {
          status: ChartAbnormalStatus.Loading,
        };
      } else {
        abnormalState = {
          status: ChartAbnormalStatus.NoData,
          description: translate(
            translationKey('Message.NoData', TranslationNamespace.UniverseConfigAndExperimentation),
          ),
          secondaryDescription: translate(
            translationKey(
              'Message.EnrollmentDataWillPopulateOnceExperimentStarts',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          ),
        };
      }

      const chartPlaceholderProps = {
        titleLabel: translate(chartConfig.titleKey),
        chartSummarySpecs: [],
        abnormalState,
      } satisfies SingleChartCardContainerProps;

      return (
        <Grid item XSmall={12}>
          <SingleChartCardContainer {...chartPlaceholderProps}>
            <div style={{ height: chartConfig.chartHeight }} />
          </SingleChartCardContainer>
        </Grid>
      );
    },
    [
      experimentQueryState.isDataLoading,
      experimentQueryState.isResponseFailed,
      experimentQueryState.isUserForbidden,
      translate,
    ],
  );

  const enrollmentBarChart = useMemo(() => {
    if (experiment && hasExperimentStarted(experiment.state)) {
      return (
        <AnalyticsComponent
          config={enrollmentBarChartConfig}
          chartContext={chartContext}
          onSelectChartRegion={null}
        />
      );
    }

    return createChartPlaceholer(enrollmentBarChartConfig);
  }, [chartContext, createChartPlaceholer, experiment]);

  const enrollmentColumnChart = useMemo(() => {
    if (experiment && hasExperimentStarted(experiment.state)) {
      return (
        <AnalyticsComponent
          config={enrollmentColumnChartConfig}
          chartContext={chartContext}
          onSelectChartRegion={null}
        />
      );
    }
    return createChartPlaceholer(enrollmentColumnChartConfig);
  }, [chartContext, createChartPlaceholer, experiment]);

  const VariantsDetails = useMemo(() => {
    if (!experiment) {
      return null;
    }

    let variantsTable: React.ReactNode;
    switch (experiment.experimentType) {
      case ExperimentProductType.Matchmaking:
        variantsTable = <VariantTableForMatchmaking validVariants={experiment.variants} />;
        break;
      case ExperimentProductType.Configs:
        variantsTable = (
          <VariantsTable
            variants={experiment.variants}
            baselinePublishedEntry={baselinePublishedEntry}
            conditionOrder={ruleOrdering?.conditionOrder}
            isDataLoading={isBaselineConfigLoading}
          />
        );
        break;
      default: {
        const exhaustiveCheck: never = experiment;
        throw new Error(`Unknown experiment type: ${String(exhaustiveCheck)}`);
      }
    }

    return (
      <Grid item XSmall={12}>
        {variantsTable}
      </Grid>
    );
  }, [baselinePublishedEntry, experiment, isBaselineConfigLoading, ruleOrdering?.conditionOrder]);

  // The read-only "Custom metrics" card, shown when the experimentation
  // templates UI flag is on and there are custom metrics to display. The metrics
  // come from the resolved `metricConfiguration` (creator-experience-config #815)
  // when the backend read is enabled, or a deterministic mock otherwise — see
  // useExperimentDetailCustomMetrics.
  const detailCustomMetrics = useExperimentDetailCustomMetrics(experiment);
  const customMetricsCard = useMemo(() => {
    if (!isExperimentationTemplatesEnabled || detailCustomMetrics.length === 0) {
      return null;
    }
    return (
      <Grid item XSmall={12}>
        <ExperimentCustomMetricsCard customMetrics={detailCustomMetrics} />
      </Grid>
    );
  }, [detailCustomMetrics, isExperimentationTemplatesEnabled]);

  const bannerInputs = useResultsBannerFacts({ experimentId, experiment });
  const banners = useMemo(
    () => (bannerInputs ? evaluateBannerRules(detailsTabRules, bannerInputs.facts) : []),
    [bannerInputs],
  );

  return (
    <Grid container item XSmall={12} gap='40px'>
      {bannerInputs && <BannerStack banners={banners} context={bannerInputs.context} />}
      <Section
        title={translate(
          translationKey(
            'Title.Section.ExperimentDetails',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )}
        collapsible>
        <Grid item XSmall={12}>
          <Grid container gap='24px' className='width-full'>
            {generalDetails.map(({ key, label, value, caption, ...state }) => (
              <GenericSummaryCard
                key={key}
                label={label}
                value={value}
                caption={caption}
                fullHeight
                {...state}
              />
            ))}
            {targetingSummaryCard}
          </Grid>
        </Grid>
        {VariantsDetails}
        {customMetricsCard}
      </Section>
      <Section
        title={translate(
          translationKey(
            'Title.Section.Enrollment',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )}>
        <Grid container item classes={{ root: enrollmentStatsContainer }}>
          <Grid container item classes={{ root: enrollmentSummaryCardsContainer }}>
            {activeDaysSummaryCard}
            {totalEnrollmentCard}
          </Grid>
          <Grid container item classes={{ root: enrollmentBarChartContainer }}>
            {enrollmentBarChart}
          </Grid>
        </Grid>
        <Grid item XSmall={12}>
          {enrollmentColumnChart}
        </Grid>
      </Section>
    </Grid>
  );
};

export default ExperimentationDetailsTab;
