import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFlag } from '@rbx/flags';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress, Grid, Tab, Tabs, Tooltip } from '@rbx/ui';
import { isEhdResultsEnabled as isEhdResultsEnabledFlag } from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  brandUntranslatableText,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import { BannerCategory, StatusBanners } from '@modules/charts-generic/components/StatusBanner';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { AnalyticsPageDescription } from '@modules/charts-generic/layout/AnalyticsPageDescription';
import { AnalyticsPageLayout } from '@modules/charts-generic/layout/AnalyticsPageLayout';
import { AnalyticsPageTitle } from '@modules/charts-generic/layout/AnalyticsPageTitle';
import { AnalyticsContextLayerInnerProvider } from '@modules/experience-analytics-shared/context/AnalyticsContextLayerProvider';
import { useAnalyticsBannerConfiguration } from '@modules/experience-analytics-shared/hooks/useStatusConfiguration';
import { defaultAnalyticsPageSurfaceConfig } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { EmptyGrid, Link } from '@modules/miscellaneous/components';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getUserUrl } from '@modules/miscellaneous/urls/www';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { ExperimentProductType } from '../../api/universeExperimentationClientEnums';
import {
  hasExperimentStarted,
  isExperimentEditable,
  isExperimentHarmDetected,
  isExperimentStartable,
  isExperimentStoppable,
} from '../../utils/experimentProperties';
import { EarlyHarmDetectedAlert } from '../components/EarlyHarmAlerts';
import StartExperimentButton from '../components/StartExperimentButton';
import StopExperimentButton from '../components/StopExperimentButton';
import ToExperimentCreateOrEditPageButton from '../components/ToExperimentCreateOrEditPageButton';
import { EARLY_HARM_WINDOW_HRS } from '../constants/earlyHarmAnalysisDefaults';
import { VariantsConfigurationForInExperienceProvider } from '../context/VariantsConfigurationForInExperienceProvider';
import { VariantsConfigurationForMatchmakingProvider } from '../context/VariantsConfigurationForMatchMakingProvider';
import useEarlyHarmDetection from '../hooks/useEarlyHarmDetection';
import useExperiment from '../hooks/useExperiment';
import useExperimentCreator from '../hooks/useExperimentCreator';
import useExperimentSRMDetected from '../hooks/useExperimentSRMDetected';
import { ExperimentDetailsTab } from '../types/UIEnums';
import ExperimentationDetailsTab from './ExperimentationDetailsTab';
import ExperimentationEarlyHarmTab, {
  EARLY_HARM_METRICS_ANCHOR_ID,
} from './ExperimentationEarlyHarmTab';
import ExperimentationResultsTab from './ExperimentationResultsTab';

const emptyArray: never[] = [];

type ExperimentationDetailsPageContentProps = {
  experimentId: string;
};

const ExperimentationDetailsPageContent = ({
  experimentId,
}: ExperimentationDetailsPageContentProps) => {
  const { ready: isEhdResultsFlagReady, value: isEhdResultsFlagValue } =
    useFlag(isEhdResultsEnabledFlag);
  const isEhdResultsEnabled = isEhdResultsFlagReady && (isEhdResultsFlagValue ?? false);

  const { translate, translateHTML, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { experiment, ...experimentQueryState } = useExperiment({
    experimentId,
  });

  const { data: experimentCreator } = useExperimentCreator(experiment?.createdBy);

  const {
    isEhdTabEnabled,
    isInWindow: isInEarlyHarmWindow,
    isStoppedInWindow: wasStoppedInEarlyHarmWindow,
    isTabAvailable: isEarlyHarmTabAvailable,
    experimentVariantsResults: earlyHarmResults,
  } = useEarlyHarmDetection({ experimentId, experiment });
  // A sample ratio mismatch makes early harm results unreliable, so the harm alert waits for the
  // check and stays hidden when it finds one.
  const { isSRMDetected, isLoading: isSRMLoading } = useExperimentSRMDetected(experimentId);
  // Started experiments show the Early harm detection tab, disabled once the 72-hour window has
  // passed. An experiment stopped inside the window shows it only when it has early harm results,
  // since the "ended after 72 hours" tooltip would be wrong for it.
  const showsEarlyHarmTab =
    isEhdTabEnabled &&
    !!experiment &&
    hasExperimentStarted(experiment.state) &&
    (!wasStoppedInEarlyHarmWindow || isEarlyHarmTabAvailable);

  const VariantsConfigurationProvider = useMemo(() => {
    if (!experiment?.experimentType) {
      return VariantsConfigurationForInExperienceProvider;
    }

    const { experimentType } = experiment;

    switch (experimentType) {
      case ExperimentProductType.Configs:
        return VariantsConfigurationForInExperienceProvider;
      case ExperimentProductType.Matchmaking:
        return VariantsConfigurationForMatchmakingProvider;
      default: {
        const exhaustiveCheck: never = experimentType;
        throw new Error(`Unknown experiment type: ${String(exhaustiveCheck)}`);
      }
    }
  }, [experiment]);

  const title = useMemo(
    () => <AnalyticsPageTitle text={brandUntranslatableText(experiment?.name ?? '')} />,
    [experiment],
  );

  const description = useMemo(() => {
    return (
      <AnalyticsPageDescription
        text={translateHTML(
          translationKey(
            'Description.Page.ExperimentationDetailsWithUser',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          [
            {
              opening: 'userLinkStart',
              closing: 'userLinkEnd',
              content: () =>
                experimentCreator?.id ? (
                  <Link href={getUserUrl(experimentCreator.id)} target='_blank'>
                    {experimentCreator?.displayName}
                  </Link>
                ) : null,
            },
          ],
        )}
      />
    );
  }, [experimentCreator, translateHTML]);

  const action = useMemo(() => {
    const isEditable = experiment && isExperimentEditable(experiment.state);
    const isStoppable = experiment && isExperimentStoppable(experiment.state);
    const isStartable = experiment && isExperimentStartable(experiment.state);

    if (!isEditable && !isStoppable && !isStartable) {
      return undefined;
    }

    return (
      <Flex gap={8}>
        {isEditable && (
          <ToExperimentCreateOrEditPageButton
            label={translate(
              translationKey(
                'Label.EditExperiment',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            )}
            color='secondary'
            experiment={experiment}
          />
        )}
        {isStoppable && (
          <StopExperimentButton
            buttonLabel={translate(
              translationKey(
                'Label.StopExperimentButton.StopExperiment',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            )}
            buttonVariant='Alert'
            experimentId={experimentId}
          />
        )}
        {isStartable && <StartExperimentButton experiment={experiment} />}
      </Flex>
    );
  }, [experiment, experimentId, translate]);

  const [query, setQuery] = useQueryParams([AnalyticsQueryParams.ExperimentDetailsTab]);
  const selectedTab = useMemo(() => {
    const queryValue = query[AnalyticsQueryParams.ExperimentDetailsTab];
    const queryTab = Array.isArray(queryValue) ? queryValue[0] : queryValue;
    if (queryTab && isValidEnumValue(ExperimentDetailsTab, queryTab)) {
      // A link to the Early harm detection tab after its window opens the Results tab instead.
      if (queryTab === ExperimentDetailsTab.EarlyHarmDetection && !isEarlyHarmTabAvailable) {
        return ExperimentDetailsTab.Results;
      }
      return queryTab;
    }

    return ExperimentDetailsTab.DetailsAndProgress;
  }, [isEarlyHarmTabAvailable, query]);
  const setSelectedTab = useCallback(
    (tab: ExperimentDetailsTab) => {
      setQuery({ [AnalyticsQueryParams.ExperimentDetailsTab]: tab });
    },
    [setQuery],
  );
  const handleSelectTab = useCallback(
    (_: React.SyntheticEvent, value: ExperimentDetailsTab) => {
      if (value === ExperimentDetailsTab.EarlyHarmDetection && !isEarlyHarmTabAvailable) {
        return;
      }
      setSelectedTab(value);
    },
    [isEarlyHarmTabAvailable, setSelectedTab],
  );

  // "See early harm metrics" opens the tab, then scrolls to its table once it renders.
  const isScrollToEarlyHarmMetricsPending = useRef(false);
  const scrollToEarlyHarmMetrics = useCallback(() => {
    const metricsTable = document.getElementById(EARLY_HARM_METRICS_ANCHOR_ID);
    if (metricsTable) {
      metricsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
      isScrollToEarlyHarmMetricsPending.current = false;
    }
  }, []);
  const handleSeeEarlyHarmMetrics = useCallback(() => {
    isScrollToEarlyHarmMetricsPending.current = true;
    if (selectedTab === ExperimentDetailsTab.EarlyHarmDetection) {
      scrollToEarlyHarmMetrics();
    } else {
      setSelectedTab(ExperimentDetailsTab.EarlyHarmDetection);
    }
  }, [scrollToEarlyHarmMetrics, selectedTab, setSelectedTab]);
  // The table renders after the tab switch and once the early harm results load.
  useEffect(() => {
    if (
      isScrollToEarlyHarmMetricsPending.current &&
      selectedTab === ExperimentDetailsTab.EarlyHarmDetection
    ) {
      scrollToEarlyHarmMetrics();
    }
  }, [earlyHarmResults, scrollToEarlyHarmMetrics, selectedTab]);

  const visibleMetrics = useMemo(() => {
    if (!experiment || selectedTab !== ExperimentDetailsTab.Results) {
      return emptyArray;
    }
    return Array.from(new Set([...experiment.goalMetrics, ...experiment.learningMetrics]));
  }, [experiment, selectedTab]);

  const { data: bannerConfigs } = useAnalyticsBannerConfiguration(
    visibleMetrics,
    undefined,
    BannerCategory.DataIssue,
  );
  const banners = useMemo(() => {
    return bannerConfigs.length ? <StatusBanners bannerConfigs={bannerConfigs} /> : undefined;
  }, [bannerConfigs]);

  const tabContent = useMemo(() => {
    if (!experiment) {
      return null;
    }

    switch (selectedTab) {
      case ExperimentDetailsTab.DetailsAndProgress:
        return <ExperimentationDetailsTab experimentId={experimentId} />;
      case ExperimentDetailsTab.Results:
        return (
          <ExperimentationResultsTab
            experimentId={experimentId}
            onSeeEarlyHarmMetrics={handleSeeEarlyHarmMetrics}
          />
        );
      case ExperimentDetailsTab.EarlyHarmDetection:
        return <ExperimentationEarlyHarmTab experimentId={experimentId} experiment={experiment} />;
      default: {
        const exhaustiveCheck: never = selectedTab;
        throw new Error(`Unhandled tab: ${String(exhaustiveCheck)}`);
      }
    }
  }, [experiment, selectedTab, experimentId, handleSeeEarlyHarmMetrics]);

  const earlyHarmTabName = tPendingTranslation(
    'Early harm detection',
    'Label of the experiment details tab with near-real-time early harm metrics.',
    translationKey(
      'Label.EarlyHarmDetection',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );
  // The tab stays focusable after the window so its tooltip can explain why it's unavailable.
  const earlyHarmTabLabel = isEarlyHarmTabAvailable ? (
    earlyHarmTabName
  ) : (
    <Tooltip
      title={tPendingTranslation(
        'Ended after the first {durationHrs} hours. Use daily results instead.',
        'Tooltip on the disabled Early harm detection tab once the early harm window has passed. {durationHrs} is the window length in hours (72).',
        translationKey(
          'Description.EarlyHarmDetectionTabEnded',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { durationHrs: String(EARLY_HARM_WINDOW_HRS) },
      )}
      placement='top'
      arrow>
      <span className='flex items-center gap-xsmall'>
        <span>{earlyHarmTabName}</span>
        <Icon name='icon-regular-circle-i' size='Small' />
      </span>
    </Tooltip>
  );

  if (experimentQueryState.isDataLoading) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  return (
    <AnalyticsContextLayerInnerProvider config={defaultAnalyticsPageSurfaceConfig}>
      <VariantsConfigurationProvider>
        <AnalyticsPageLayout
          title={title}
          description={description}
          action={action}
          banners={banners}>
          {/* The top margin spaces the alert from the header row, which has no bottom margin. The
              alert renders nothing without harm, so the check here keeps its margins out too. */}
          {isInEarlyHarmWindow &&
            !isSRMLoading &&
            !isSRMDetected &&
            experiment &&
            isExperimentHarmDetected(earlyHarmResults) && (
              <Grid item XSmall={12} marginTop='24px' marginBottom='16px'>
                <EarlyHarmDetectedAlert
                  experimentName={experiment.name}
                  experimentVariantsResults={earlyHarmResults}
                  onSeeEarlyHarmMetrics={handleSeeEarlyHarmMetrics}
                />
              </Grid>
            )}
          <Grid item XSmall={12} marginBottom='24px'>
            <Tabs
              value={selectedTab}
              onChange={handleSelectTab}
              variant={showsEarlyHarmTab ? 'fullWidth' : undefined}>
              <Tab
                label={translate(
                  translationKey(
                    'Label.DetailsAndProgress',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
                value={ExperimentDetailsTab.DetailsAndProgress}
              />
              <Tab
                label={translate(
                  translationKey(
                    !isEhdTabEnabled && isEhdResultsEnabled && experiment?.isEarlyHarmAnalysisPeriod
                      ? 'Label.Metrics'
                      : 'Label.Results',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
                value={ExperimentDetailsTab.Results}
              />
              {showsEarlyHarmTab && (
                <Tab
                  label={earlyHarmTabLabel}
                  value={ExperimentDetailsTab.EarlyHarmDetection}
                  aria-disabled={!isEarlyHarmTabAvailable}
                  className={isEarlyHarmTabAvailable ? undefined : 'content-muted'}
                />
              )}
            </Tabs>
          </Grid>
          {tabContent}
        </AnalyticsPageLayout>
      </VariantsConfigurationProvider>
    </AnalyticsContextLayerInnerProvider>
  );
};

export default withTranslation(ExperimentationDetailsPageContent, [
  TranslationNamespace.Controls,
  TranslationNamespace.UniverseConfigAndExperimentation,
  TranslationNamespace.Analytics,
]);
