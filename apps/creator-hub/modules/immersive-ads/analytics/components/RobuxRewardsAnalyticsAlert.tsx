import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { ArbitraryComponentConfig } from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsArbitraryComponent';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useEligibility } from '../../contexts/EligibilityContext';
import usePlayWithRewardPlacementIds from '../../hooks/usePlayWithRewardPlacementIds';
import { hasDeveloperProductRewards, PlacementStatus } from '../../types/placementTypes';

const RobuxRewardsAnalyticsAlert = () => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { eligibilityState } = useEligibility();
  const { showPwRRobuxRewards } = eligibilityState;
  const { playWithRewardPlacements } = usePlayWithRewardPlacementIds(showPwRRobuxRewards);

  // An enabled placement with no active or test-mode developer products only serves Robux.
  // Non-critical notice, so it stays hidden while placements load or if they fail.
  const isRobuxOnly = playWithRewardPlacements.some(
    (placement) =>
      placement.status === PlacementStatus.PLACEMENT_STATUS_ACTIVE &&
      !hasDeveloperProductRewards(placement.rewards),
  );
  if (!showPwRRobuxRewards || !isRobuxOnly) {
    return null;
  }

  return (
    <Alert
      severity='Warning'
      variant='Feedback'
      hasCloseAffordance={false}
      className='margin-bottom-medium'>
      {translate(
        translationKey(
          'Description.RobuxRewardsLowEarnings',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
    </Alert>
  );
};

export const robuxRewardsAnalyticsAlertConfig: ArbitraryComponentConfig = {
  type: AnalyticsComponentType.NonGeneric,
  metrics: [],
  renderer: { type: 'isolated', render: () => <RobuxRewardsAnalyticsAlert /> },
};

export default RobuxRewardsAnalyticsAlert;
