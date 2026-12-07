import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

interface RobuxRewardsBetaAlertProps {
  hasRewardItems: boolean;
  className?: string;
}

const RobuxRewardsBetaAlert = ({ hasRewardItems, className }: RobuxRewardsBetaAlertProps) => {
  const { translate } = useTranslationWrapper(useTranslation());

  return (
    <Alert
      severity={hasRewardItems ? 'Info' : 'Warning'}
      variant='Feedback'
      hasCloseAffordance={false}
      className={className}>
      {hasRewardItems
        ? translate(
            translationKey(
              'Description.RobuxRewardsWithRewardItems',
              TranslationNamespace.ImmersiveAdsAnalytics,
            ),
          )
        : translate(
            translationKey(
              'Description.RobuxRewardsNoRewardItems',
              TranslationNamespace.ImmersiveAdsAnalytics,
            ),
          )}
    </Alert>
  );
};

export default RobuxRewardsBetaAlert;
