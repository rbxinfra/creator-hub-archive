import { Link, Toggle } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { FREE_TRIAL_TOP_BAR_CHIP_NOTIFICATION_NAME } from '../../constants';
import { usePersonalizedShop } from '../../hooks/usePersonalizedShop';
import { useShopFreeTrialsNewBadge } from '../../hooks/useShopFreeTrialsNewBadge';
import { useUpdateNotificationSettings } from '../../queries/useUpdateNotificationSettings';
import { openFreeTrialButtonDetailsDialog } from '../dialogs/FreeTrialButtonDetailsDialog';

export default function FreeTrialTopBarChipToggle({ universeId }: { universeId: number }) {
  const { data: shop } = usePersonalizedShop(universeId);
  const { mutate } = useUpdateNotificationSettings(universeId);
  const { dismiss: dismissFreeTrialsNewBadge } = useShopFreeTrialsNewBadge(universeId);
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);

  if (!shop) {
    return null;
  }

  const topBarChipSetting = shop.notificationSettings.find(
    (setting) => setting.name === FREE_TRIAL_TOP_BAR_CHIP_NOTIFICATION_NAME,
  );

  if (!topBarChipSetting) {
    return null;
  }

  return (
    <div className='flex items-center gap-large'>
      <div className='flex flex-col'>
        <span className='text-heading-small'>{translate('Label.FreeTrialButton')}</span>
        <div className='flex flex-col items-start gap-xsmall medium:flex-row medium:items-center'>
          <span id='free-trial-button-description' className='text-body-medium'>
            {translate('Description.FreeTrialButton')}
          </span>
          <Link
            as='button'
            color='Standard'
            underline='always'
            size='Medium'
            className='text-no-wrap'
            onClick={openFreeTrialButtonDetailsDialog}>
            {translate('Action.ViewFreeTrialButtonDetails')}
          </Link>
        </div>
      </div>
      <Toggle
        aria-label={translate('Label.AriaLabel.FreeTrialButton')}
        aria-describedby='free-trial-button-description'
        size='Medium'
        placement='End'
        isChecked={topBarChipSetting.isEnabled}
        onCheckedChange={(isChecked) => {
          dismissFreeTrialsNewBadge();
          mutate({
            shopId: shop.shopId,
            notificationSettings: [
              { name: FREE_TRIAL_TOP_BAR_CHIP_NOTIFICATION_NAME, isEnabled: isChecked },
            ],
          });
        }}
      />
    </div>
  );
}
