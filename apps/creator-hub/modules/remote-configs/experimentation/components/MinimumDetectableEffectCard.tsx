import React, { useMemo } from 'react';
import { NumberFormatter } from '@rbx/core';
import { useTranslation } from '@rbx/intl';
import {
  Card,
  CardContent,
  InfoOutlinedIcon,
  makeStyles,
  Skeleton,
  Typography,
  WarningIcon,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useLocale from '@modules/charts-generic/context/useLocale';
import type {
  ExperimentMetricInput,
  TargetingCriteria,
} from '@modules/clients/analytics/universeExperimentation';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { ExperimentMetricToRAQIV2Metric } from '../../api/makeValidatedExperimentationAPI';
import type { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import useExperimentMDECalculation, {
  isMdeUndefinedError,
} from '../hooks/useExperimentMDECalculation';

// A creator-defined goal metric: its MDE input and creator-provided name.
export type CustomGoalMetric = {
  metricInput: ExperimentMetricInput;
  name: string;
};

type MinimumDetectableEffectCardProps = {
  // The goal metric: a built-in `metric` or a `customGoal`.
  metric: ExperimentMetric | null;
  customGoal?: CustomGoalMetric;
  exposurePercent: number;
  durationDays: number;
  baselineProportion: number;
  variantProportions: number[];
  targetingCriteria?: TargetingCriteria;
};

const useStyles = makeStyles()(() => ({
  cardContent: {
    padding: `24px`,
  },
  statsContainer: {
    display: 'flex',
    gap: '16px',
    marginTop: '16px',
  },
  secondaryDescriptionBlock: {
    marginTop: '16px',
  },
}));

const Stats: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div>
    <Typography variant='smallLabel1' component='div'>
      {label}
    </Typography>
    <Typography variant='h4'>{value}</Typography>
  </div>
);

const MinimumDetectableEffectCard = ({
  metric,
  customGoal,
  exposurePercent,
  durationDays,
  baselineProportion,
  variantProportions,
  targetingCriteria,
}: MinimumDetectableEffectCardProps) => {
  const locale = useLocale();
  const { translate, translateHTML, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    classes: { cardContent, statsContainer, secondaryDescriptionBlock },
  } = useStyles();

  const { mde, isFetching, error } = useExperimentMDECalculation({
    exposurePercent,
    goalMetric: metric,
    goalMetricInput: customGoal?.metricInput,
    durationDays,
    baselineProportion,
    variantProportions,
    targetingCriteria,
  });

  const { metricLabel } = useMemo(() => {
    if (customGoal) {
      return { metricLabel: customGoal.name };
    }
    if (!metric) {
      return { metricLabel: '' };
    }
    const { localizedName } = getAnalyticsMetricDisplayConfig(
      ExperimentMetricToRAQIV2Metric[metric],
    );
    return {
      metricLabel: translate(localizedName),
    };
  }, [customGoal, metric, translate]);

  const notApplicableLabel = tPendingTranslation(
    'N/A',
    'Shown in place of the minimum detectable effect value when it cannot be estimated for the current setup.',
    translationKey(
      'Label.MDE.NotApplicable',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  // Custom metric MDE drops optional filters the variance data can't apply.
  const approximateDescription = mde?.isApproximate
    ? tPendingTranslation(
        'This estimate ignores some of the metric filters, so the actual minimum detectable effect may differ.',
        'Note on the minimum detectable effect card when the estimate could not apply all custom metric filters.',
        translationKey(
          'Description.MDE.ApproximateCustomMetric',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      )
    : undefined;

  const { audienceValue, mdeValue, description, secondaryDescription } = useMemo(() => {
    if (isFetching) {
      return {
        audienceValue: <Skeleton width={60} animate />,
        mdeValue: <Skeleton width={60} animate />,
        description: <Skeleton height={120} animate variant='rectangular' />,
      };
    }

    if (isMdeUndefinedError(error)) {
      return {
        audienceValue: '--',
        mdeValue: '--',
        description: tPendingTranslation(
          'A minimum detectable effect can’t be estimated because this metric currently averages to zero. Choose another metric or adjust its filters.',
          'Description on the minimum detectable effect card when the goal metric baseline is zero, so a relative effect cannot be computed.',
          translationKey(
            'Description.MDE.UndefinedBaseline',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
      };
    }

    if (error) {
      return {
        audienceValue: '--',
        mdeValue: '--',
        description: translateHTML(
          translationKey(
            'Description.MDE.Error',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks: React.ReactNode) {
                return (
                  <Link href={creatorHub.docs.getExperimentationBestPracticesUrl()} target='_blank'>
                    {chunks}
                  </Link>
                );
              },
            },
          ],
        ),
      };
    }

    if (!mde) {
      return {
        audienceValue: '--',
        mdeValue: '--',
        description: translateHTML(
          translationKey(
            'Description.MDE.NoMDE',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks: React.ReactNode) {
                return (
                  <Link href={creatorHub.docs.getExperimentationBestPracticesUrl()} target='_blank'>
                    {chunks}
                  </Link>
                );
              },
            },
          ],
        ),
      };
    }

    if (mde.totalSampleSize === 0 || !mde.meetThreshold) {
      return {
        audienceValue: 0,
        mdeValue: (
          <>
            <span>{notApplicableLabel}</span> <InfoOutlinedIcon color='error' />
          </>
        ),
        description: translateHTML(
          translationKey(
            'Description.MDE.MDEBelowMinimumSampleSize',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          [
            {
              opening: 'boldStart',
              closing: 'boldEnd',
              content(chunks: React.ReactNode) {
                return <Typography variant='subtitle2'>{chunks}</Typography>;
              },
            },
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks: React.ReactNode) {
                return (
                  <Link href={creatorHub.docs.getExperimentationBestPracticesUrl()} target='_blank'>
                    {chunks}
                  </Link>
                );
              },
            },
          ],
        ),
        secondaryDescription: translate(
          translationKey(
            'Description.MDE.MDEForMetricTooltip',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
      };
    }

    const localizedNumberFormatter = new NumberFormatter(locale, '');
    const formattedAudienceValue = localizedNumberFormatter.getCustomNumber(
      mde.totalSampleSize,
      {},
    );

    if (mde.mdeRelativePercentage > 100) {
      // case 1
      return {
        audienceValue: formattedAudienceValue,
        mdeValue: (
          <>
            <span>{`>100%`}</span> <WarningIcon color='warning' />
          </>
        ),
        description: translateHTML(
          translationKey(
            'Description.MDE.MDEOver100',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          [
            {
              opening: 'boldStart',
              closing: 'boldEnd',
              content(chunks: React.ReactNode) {
                return <Typography variant='subtitle2'>{chunks}</Typography>;
              },
            },
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks: React.ReactNode) {
                return (
                  <Link href={creatorHub.docs.getExperimentationBestPracticesUrl()} target='_blank'>
                    {chunks}
                  </Link>
                );
              },
            },
          ],
        ),
        secondaryDescription: translate(
          translationKey(
            'Description.MDE.MDEForMetricTooltip',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
      };
    }

    let formattedMdeValue: React.ReactNode;
    let key = translationKey(
      'Description.MDE',
      TranslationNamespace.UniverseConfigAndExperimentation,
    );
    if (!mde.mdeRelativePercentage) {
      // case 3
      formattedMdeValue = (
        <>
          <span>{notApplicableLabel}</span> <WarningIcon color='warning' />
        </>
      );
      key = translationKey(
        'Description.MDE.ChooseAnotherMetric',
        TranslationNamespace.UniverseConfigAndExperimentation,
      );
    } else if (mde.mdeRelativePercentage < 0.1) {
      formattedMdeValue = localizedNumberFormatter
        .getCustomNumber(mde.mdeRelativePercentage / 100, {
          notation: 'scientific',
        })
        .toString();
    } else {
      formattedMdeValue = localizedNumberFormatter
        .getCustomNumber(mde.mdeRelativePercentage / 100, {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 3,
        })
        .toString();
    }

    return {
      audienceValue: formattedAudienceValue,
      mdeValue: formattedMdeValue,
      description: translateHTML(key, [
        {
          opening: 'boldStart',
          closing: 'boldEnd',
          content(chunks: React.ReactNode) {
            return <Typography variant='subtitle2'>{chunks}</Typography>;
          },
        },
        {
          opening: 'linkStart',
          closing: 'linkEnd',
          content(chunks: React.ReactNode) {
            return (
              <Link href={creatorHub.docs.getExperimentationBestPracticesUrl()} target='_blank'>
                {chunks}
              </Link>
            );
          },
        },
      ]),
    };
  }, [
    isFetching,
    error,
    mde,
    locale,
    translateHTML,
    translate,
    tPendingTranslation,
    notApplicableLabel,
  ]);

  return (
    <Card>
      <CardContent classes={{ root: cardContent }}>
        <Typography variant='body1' component='div'>
          {description}
        </Typography>
        {secondaryDescription && (
          <Typography variant='body1' component='div' classes={{ root: secondaryDescriptionBlock }}>
            {secondaryDescription}
          </Typography>
        )}
        {approximateDescription && !isFetching && (
          <Typography variant='body1' component='div' classes={{ root: secondaryDescriptionBlock }}>
            {approximateDescription}
          </Typography>
        )}
        <div className={statsContainer}>
          <Stats
            label={translate(
              translationKey(
                'Label.MDE.EstimatedAudience',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            )}
            value={audienceValue}
          />
          <Stats
            label={translate(
              translationKey(
                'Label.MDE.MDEForMetric',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
              { metric: metricLabel },
            )}
            value={mdeValue}
          />
        </div>
      </CardContent>
    </Card>
  );
};

export default MinimumDetectableEffectCard;
