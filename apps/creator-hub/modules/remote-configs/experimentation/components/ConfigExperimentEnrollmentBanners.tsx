import { useMemo } from 'react';
import { withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  ExperimentProductType,
  ExperimentState,
} from '../../api/universeExperimentationClientEnums';
import useExperimentLockedKeys from '../../hooks/useExperimentLockedKeys';
import { getExperimentRunningDays } from '../../utils/experimentProperties';
import { configsPageRules, evaluateBannerRules } from '../banners/bannerRules';
import BannerStack from '../banners/BannerStack';
import useExperiment from '../hooks/useExperiment';
import useExperimentEnrollmentWarning from '../hooks/useExperimentEnrollmentWarning';

const emptyEntries: never[] = [];

const ConfigExperimentEnrollmentBanner = ({ experimentId }: { experimentId: string }) => {
  const { experiment, isDataLoading, isResponseFailed } = useExperiment({ experimentId });
  const enrollment = useExperimentEnrollmentWarning(experiment);
  const banners = useMemo(
    () => evaluateBannerRules(configsPageRules, { enrollment }),
    [enrollment],
  );
  const context = useMemo(
    () => ({
      experimentId,
      experimentName: experiment?.name,
      daysRunning: experiment ? getExperimentRunningDays(experiment) : undefined,
    }),
    [experiment, experimentId],
  );
  if (isDataLoading || isResponseFailed || !experiment) {
    return null;
  }
  return <BannerStack banners={banners} context={context} />;
};

const ConfigExperimentEnrollmentBanners = () => {
  const { experimentsSummary, isLoading, isError } = useExperimentLockedKeys(emptyEntries);
  if (isLoading || isError) {
    return null;
  }
  return (
    <>
      {experimentsSummary
        ?.filter(
          (experiment) =>
            experiment.state === ExperimentState.Running &&
            experiment.experimentType === ExperimentProductType.Configs,
        )
        .map((experiment) => (
          <ConfigExperimentEnrollmentBanner key={experiment.id} experimentId={experiment.id} />
        ))}
    </>
  );
};

export default withTranslation(ConfigExperimentEnrollmentBanners, [
  TranslationNamespace.UniverseConfigAndExperimentation,
]);
