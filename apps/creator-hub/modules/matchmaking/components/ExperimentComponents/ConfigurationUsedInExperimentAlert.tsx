import { useCallback } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { Button, Alert, AlertTitle } from '@rbx/ui';
import { analyticsExperimentsNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import buildExperienceAnalyticsUrlWithParams from '@modules/charts-generic/utils/analyticsUrlBuilder';
import { ExperimentState } from '@modules/remote-configs/api/universeExperimentationClientEnums';
import type { ValidExperiment } from '@modules/remote-configs/api/validExperimentationTypes';

type ConfigurationUsedInExperimentAlertProps = {
  experiment: ValidExperiment;
};

const ConfigurationUsedInExperimentAlert = ({
  experiment,
}: ConfigurationUsedInExperimentAlertProps) => {
  const { translate } = useTranslation();

  const router = useRouter();
  const { id: universeId } = router.query;

  const renderAlertTitle = useCallback(() => {
    if (
      experiment.state === ExperimentState.Running ||
      experiment.state === ExperimentState.Scheduled
    ) {
      return (
        <AlertTitle paddingTop={0.5}>
          {translate('Alert.Title.CustomConfigurationUsedInRunningExperiment')}
        </AlertTitle>
      );
    }

    if (experiment.state === ExperimentState.Draft) {
      return (
        <AlertTitle paddingTop={0.5}>
          {translate('Alert.Title.CustomConfigurationUsedInDraftExperiment')}
        </AlertTitle>
      );
    }

    return null;
  }, [translate, experiment.state]);

  if (!experiment) {
    return null;
  }

  return (
    <Alert
      severity='warning'
      variant='outlined'
      action={
        <Button
          component={NextLink}
          href={`${buildExperienceAnalyticsUrlWithParams(
            analyticsExperimentsNavigationItem,
            {},
            Number(universeId),
          )}/${experiment.id}/experiment-details`}
          color='inherit'
          size='small'>
          {translate('Button.GoToExperiment')}
        </Button>
      }>
      {renderAlertTitle()}
    </Alert>
  );
};

export default ConfigurationUsedInExperimentAlert;
