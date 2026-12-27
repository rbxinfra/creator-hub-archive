import type { FC } from 'react';
import { useMemo } from 'react';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Button,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Grid } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { EmptyGrid } from '@modules/miscellaneous/components';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import { hasSufficientEarlyHarmSampleSize } from '../banners/bannerFacts';
import type { BannerSpec } from '../banners/bannerRules';
import BannerStack from '../banners/BannerStack';
import ExperimentMetricsResultTable from '../components/ExperimentMetricsResultTable';
import {
  DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS,
  EARLY_HARM_WINDOW_HRS,
} from '../constants/earlyHarmAnalysisDefaults';
import useEarlyHarmDetection from '../hooks/useEarlyHarmDetection';
import useExperimentSRMDetected from '../hooks/useExperimentSRMDetected';
import { buildResultsBasedResponseForMetric } from '../utils/resultsBasedResponse';
import type { ResultsMetric } from '../utils/resultsMetric';
import { resultsMetricKey } from '../utils/resultsMetric';

/** DOM id of the Early harm metrics table, the target of "See early harm metrics" links. */
export const EARLY_HARM_METRICS_ANCHOR_ID = 'early-harm-metrics';

const notLoadingState = {
  isDataLoading: false,
  isResponseFailed: false,
  isUserForbidden: false,
};

type ExperimentationEarlyHarmTabProps = {
  experimentId: string;
  experiment: ValidExperiment;
};

const ExperimentationEarlyHarmTab: FC<ExperimentationEarlyHarmTabProps> = ({
  experimentId,
  experiment,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { ready, experimentVariantsResults, isLoading, isRefreshing, error, refresh } =
    useEarlyHarmDetection({
      experimentId,
      experiment,
    });
  const { isSRMDetected, isLoading: isSRMLoading } = useExperimentSRMDetected(experimentId);

  const orderedVariants = useMemo(
    () => experiment.variants.slice().sort((a) => (a.isBaseline ? -1 : 0)),
    [experiment.variants],
  );

  // The metrics IXP computes early harm results for. The table sorts them by name, as the Results
  // tab's scorecards do.
  const { metricKeys, metricsByKey, responsesByMetric } = useMemo(() => {
    const resultMetrics = new Set<ExperimentMetric>();
    experimentVariantsResults?.variantResults.forEach((metricResults) => {
      metricResults.forEach((_, metric) => resultMetrics.add(metric));
    });
    const ordered = Array.from(
      new Set([...experiment.goalMetrics, ...experiment.learningMetrics, ...resultMetrics]),
    ).filter((metric) => resultMetrics.has(metric));

    const byKey = new Map<string, ResultsMetric>();
    const responses = new Map<string, RAQIV2QueryResponses | null>();
    ordered.forEach((metric) => {
      const resultsMetric: ResultsMetric = { type: 'builtIn', metric };
      const key = resultsMetricKey(resultsMetric);
      byKey.set(key, resultsMetric);
      responses.set(
        key,
        buildResultsBasedResponseForMetric(metric, experimentVariantsResults, orderedVariants),
      );
    });
    return {
      metricKeys: Array.from(byKey.keys()),
      metricsByKey: byKey,
      responsesByMetric: responses,
    };
  }, [
    experiment.goalMetrics,
    experiment.learningMetrics,
    experimentVariantsResults,
    orderedVariants,
  ]);

  const refreshLabel = tPendingTranslation(
    'Refresh',
    'Button on the Early harm detection tab that fetches the latest early harm metrics.',
    translationKey(
      'Action.RefreshEarlyHarmMetrics',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const refreshButton = (
    <Button
      variant='Utility'
      size='Small'
      icon='icon-filled-arrow-spin-clockwise'
      // isLoading only shows the spinner, so a refresh in progress also disables the button. It
      // also hides the text, so the label keeps the button named for screen readers.
      isLoading={isRefreshing}
      isDisabled={isRefreshing}
      aria-label={refreshLabel}
      aria-busy={isRefreshing}
      onClick={refresh}>
      {refreshLabel}
    </Button>
  );

  const emptyStateRefreshButton = (
    <Button
      variant='Standard'
      size='Medium'
      icon='icon-filled-arrow-spin-clockwise'
      // isLoading only shows the spinner, so a refresh in progress also disables the button. It
      // also hides the text, so the label keeps the button named for screen readers.
      isLoading={isRefreshing}
      isDisabled={isRefreshing}
      aria-label={refreshLabel}
      aria-busy={isRefreshing}
      onClick={refresh}>
      {refreshLabel}
    </Button>
  );

  // A sample ratio mismatch makes the results unreliable, so its warning replaces the small-sample one.
  const hasResults = metricKeys.length > 0;
  let warning: BannerSpec | undefined;
  if (isSRMDetected) {
    warning = { id: 'srm', actions: ['learnMore'] };
  } else if (hasResults && !hasSufficientEarlyHarmSampleSize(experimentVariantsResults)) {
    warning = { id: 'ehdInsufficientSample', actions: ['learnMore'] };
  }

  let content;
  // `useFlag` starts unresolved on every mount, so wait for it rather than show the pending state.
  if (!ready || isLoading || isSRMLoading) {
    content = (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  } else if (!hasResults && error) {
    content = (
      <EmptyStateBorder>
        <EmptyState
          icon='icon-regular-circle-x'
          title={tPendingTranslation(
            "Early harm metrics couldn't load",
            'Title of the Early harm detection tab when fetching early harm metrics fails.',
            translationKey(
              'Title.EarlyHarmMetricsFailed',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
          description={tPendingTranslation(
            'Refresh to try again. If it keeps failing, check back in a few minutes.',
            'Description on the Early harm detection tab when fetching early harm metrics fails.',
            translationKey(
              'Description.EarlyHarmMetricsFailed',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}>
          {emptyStateRefreshButton}
        </EmptyState>
      </EmptyStateBorder>
    );
  } else if (!hasResults) {
    content = (
      <EmptyStateBorder>
        <EmptyState
          icon='icon-regular-clock'
          title={tPendingTranslation(
            'Early harm metrics are on the way',
            'Title of the Early harm detection tab before the first early harm metrics arrive.',
            translationKey(
              'Title.EarlyHarmMetricsPending',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
          description={tPendingTranslation(
            'Metrics appear within about {updateFrequencyMins} minutes of launch, then refresh every {updateFrequencyMins} minutes.',
            'Description on the Early harm detection tab before the first early harm metrics arrive. {updateFrequencyMins} is the update interval in minutes (5).',
            translationKey(
              'Description.EarlyHarmMetricsPending',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
            { updateFrequencyMins: String(DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS) },
          )}>
          {emptyStateRefreshButton}
        </EmptyState>
      </EmptyStateBorder>
    );
  } else {
    content = (
      <div id={EARLY_HARM_METRICS_ANCHOR_ID} className='width-full'>
        <ExperimentMetricsResultTable
          orderedExperimentVariants={orderedVariants}
          state={notLoadingState}
          titleKey={translationKey(
            'Title.EarlyHarmMetrics',
            TranslationNamespace.UniverseConfigAndExperimentation,
          )}
          title={tPendingTranslation(
            'Early harm metrics',
            'Title of the table of early harm metrics on the Early harm detection tab.',
            translationKey(
              'Title.EarlyHarmMetrics',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
          headerAction={refreshButton}
          raqiResponseByMetric={responsesByMetric}
          metricsByKey={metricsByKey}
          experimentVariantsResults={experimentVariantsResults}
          resultsSource={ExperimentResultsSource.Ehd}
          showResultsUpdatedAt
          isEarlyHarmAnalysisPeriod
          earlyHarmDurationHrs={EARLY_HARM_WINDOW_HRS}
          isSRMDetected={isSRMDetected}
        />
      </div>
    );
  }

  return (
    <Grid item XSmall={12}>
      <section className='flex flex-col gap-xxlarge width-full'>
        <div className='flex flex-col gap-large'>
          <div className='flex flex-col gap-small'>
            <h2 className='text-heading-medium content-emphasis margin-none'>
              {tPendingTranslation(
                'Early Harm Detection',
                'Heading of the Early harm detection tab on the experiment details page.',
                translationKey(
                  'Title.EarlyHarmDetection',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
            </h2>
            <p className='text-body-medium content-default margin-none'>
              {tPendingTranslation(
                'Early Harm Detection provides near-real-time insights into business-critical metrics. Use these results (refreshed every {updateFrequencyMins} minutes) to guide fast iteration for early stopping, but rely on the daily results scorecard for launch decisions. Results generate continuously for {durationHrs} hours from experiment start.',
                'Description at the top of the Early harm detection tab. {updateFrequencyMins} is the update interval in minutes (5). {durationHrs} is the early harm window in hours (72).',
                translationKey(
                  'Description.EarlyHarmDetectionTab',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
                {
                  updateFrequencyMins: String(DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS),
                  durationHrs: String(EARLY_HARM_WINDOW_HRS),
                },
              )}
            </p>
          </div>
          <Accordion size='Small'>
            <AccordionItem>
              <AccordionItemTrigger>
                <span>
                  {tPendingTranslation(
                    'Why early harm and daily results can differ',
                    'Expandable section title on the Early harm detection tab.',
                    translationKey(
                      'Title.EarlyHarmVersusDailyResults',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  )}
                </span>
              </AccordionItemTrigger>
              <AccordionItemContent>
                <ul className='flex flex-col gap-small margin-none padding-left-large [list-style-type:disc] text-body-medium content-default'>
                  <li>
                    {tPendingTranslation(
                      'Early harm results count activity after each player joins the experiment, while daily results group activity by reporting day and can include activity from before a player joined, especially on the first day.',
                      'First bullet in the "Why early harm and daily results can differ" section on the Early harm detection tab.',
                      translationKey(
                        'Description.EarlyHarmVersusDailyResults.Enrollment',
                        TranslationNamespace.UniverseConfigAndExperimentation,
                      ),
                    )}
                  </li>
                  <li>
                    {tPendingTranslation(
                      'Some metrics are calculated slightly differently between the two views, which can change the group averages and the relative lift from the control group. The overall result direction and decision should align between the two.',
                      'Second bullet in the "Why early harm and daily results can differ" section on the Early harm detection tab.',
                      translationKey(
                        'Description.EarlyHarmVersusDailyResults.Calculation',
                        TranslationNamespace.UniverseConfigAndExperimentation,
                      ),
                    )}
                  </li>
                  <li>
                    {tPendingTranslation(
                      'Use early harm results to decide whether to stop an experiment early, and daily results to evaluate overall impact of your treatment(s).',
                      'Third bullet in the "Why early harm and daily results can differ" section on the Early harm detection tab.',
                      translationKey(
                        'Description.EarlyHarmVersusDailyResults.Usage',
                        TranslationNamespace.UniverseConfigAndExperimentation,
                      ),
                    )}
                  </li>
                </ul>
              </AccordionItemContent>
            </AccordionItem>
          </Accordion>
        </div>
        <div className='flex flex-col gap-large width-full'>
          {warning && (
            <BannerStack
              banners={[warning]}
              context={{ experimentId, isEhdResultsEnabled: true }}
            />
          )}
          <div className='width-full'>{content}</div>
        </div>
      </section>
    </Grid>
  );
};

export default ExperimentationEarlyHarmTab;
