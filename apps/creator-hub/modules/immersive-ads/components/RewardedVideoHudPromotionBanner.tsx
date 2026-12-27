import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useThemeMode } from '@rbx/settings';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import PromotionBanner from '@modules/monetization-shared/promotion-banner/PromotionBanner';

const PLAY_ICON_LIGHT = `${process.env.assetPathPrefix}/immersive-ads/rewarded-video-hud-banner-play-light.webp`;
const PLAY_ICON_DARK = `${process.env.assetPathPrefix}/immersive-ads/rewarded-video-hud-banner-play-dark.webp`;
const LIGHT_ILLUSTRATION = { src: PLAY_ICON_LIGHT };
const DARK_ILLUSTRATION = { src: PLAY_ICON_DARK };
// Overrides Foundation Button Large (48px, padding-x-medium) to match Play with Reward's rbx/ui large button.
const SIGN_UP_BUTTON_CLASS_NAME = '!height-[50px] !min-height-[50px] !padding-x-[22px]';

const RewardedVideoHudPromotionBanner = ({ className }: { className?: string }) => {
  const translation = useTranslation();
  const { translate } = useTranslationWrapper(translation);
  const { themeMode } = useThemeMode();

  return (
    <PromotionBanner
      className={className}
      title={translate(
        translationKey(
          'Title.RewardedVideoHudPromotionBanner',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
      description={translate(
        translationKey(
          'Description.RewardedVideoHudPromotionBanner',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
      primary={
        <Button asChild variant='Emphasis' size='Large' className={SIGN_UP_BUTTON_CLASS_NAME}>
          <a href={docs.getRewardedVideoHudsPreviewUrl()} target='_blank' rel='noopener noreferrer'>
            {translate(
              translationKey('Action.SignUpNow', TranslationNamespace.ImmersiveAdsAnalytics),
            )}
          </a>
        </Button>
      }
      illustration={themeMode === 'dark' ? DARK_ILLUSTRATION : LIGHT_ILLUSTRATION}
    />
  );
};

export default withTranslation(RewardedVideoHudPromotionBanner, [
  TranslationNamespace.ImmersiveAdsAnalytics,
]);
