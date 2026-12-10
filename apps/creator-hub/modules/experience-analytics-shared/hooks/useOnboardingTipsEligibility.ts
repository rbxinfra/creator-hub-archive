'use memo';

import { useCallback, useMemo, useState } from 'react';
import { modelHistoryClient } from '@modules/clients/analytics';
import { featureKeyToStepKeyOrder, OnboardingFeatureKey } from '../constants/onboardingTipsConfigs';
import singleToMappedRequest from './singleToMappedRequest';
import useMappedApiRequest from './useMappedApiRequest';

const featureKeys = Object.values(OnboardingFeatureKey).filter(
  (featureKey) => featureKeyToStepKeyOrder[featureKey] !== undefined,
);

const featureToEligibilityDefaultMap = featureKeys.reduce((maps, value) => {
  maps.set(value, false);
  return maps;
}, new Map<OnboardingFeatureKey, boolean>());

const useOnboardingTipsEligibility = (featureKey?: OnboardingFeatureKey) => {
  const requestedFeatureKeys = useMemo(
    () => (featureKey ? [featureKey] : featureKeys),
    [featureKey],
  );
  const [eligibilityOverrides, setEligibilityOverrides] = useState<
    Map<OnboardingFeatureKey, boolean>
  >(new Map());

  const makeMappedRequest = useMemo(
    () => singleToMappedRequest(modelHistoryClient.shouldUserSeeModal),
    [],
  );
  const { data: initialDataForAllFeatureKey } = useMappedApiRequest(
    requestedFeatureKeys,
    makeMappedRequest,
  );

  const revokeOnboardingTipsEligibility = useCallback(async (key: OnboardingFeatureKey) => {
    const updatedVisibility = await modelHistoryClient.recordUserSeenModal(key);
    setEligibilityOverrides((prevRecord) => {
      const newRecord = new Map(prevRecord);
      newRecord.set(key, updatedVisibility);
      return newRecord;
    });
  }, []);

  const featureOnboardingEligibilityRecord = useMemo(() => {
    const fetchedEligibility = initialDataForAllFeatureKey
      ? new Map(
          Array.from(initialDataForAllFeatureKey.entries()).map(([key, value]) => [key, !!value]),
        )
      : featureToEligibilityDefaultMap;
    return new Map([...fetchedEligibility, ...eligibilityOverrides]);
  }, [eligibilityOverrides, initialDataForAllFeatureKey]);

  return {
    featureOnboardingEligibilityRecord,
    revokeOnboardingTipsEligibility,
  };
};

export default useOnboardingTipsEligibility;
