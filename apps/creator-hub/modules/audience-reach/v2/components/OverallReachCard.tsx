import type { FC } from 'react';
import { UniverseAudienceReachEnum } from '@rbx/client-core-content-api/v1';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

interface OverallReachCardProps {
  universeAudienceReach: UniverseAudienceReachEnum;
}

const OverallReachCard: FC<OverallReachCardProps> = ({ universeAudienceReach }) => {
  const { translate } = useTranslation();

  let valueLabel: string;
  switch (universeAudienceReach) {
    case UniverseAudienceReachEnum.Private:
      valueLabel = translate('Label.Private');
      break;
    case UniverseAudienceReachEnum.PersonalUse:
      valueLabel = translate('Label.PersonalUse');
      break;
    case UniverseAudienceReachEnum.Ages18Plus:
      valueLabel = translate('Label.Ages18Plus');
      break;
    case UniverseAudienceReachEnum.Ages17Plus:
      valueLabel = translate('Label.Ages17Plus');
      break;
    case UniverseAudienceReachEnum.Ages16Plus:
      valueLabel = translate('Label.Ages16Plus');
      break;
    case UniverseAudienceReachEnum.Ages16PlusAndTrustedFriends:
      valueLabel = translate('Label.Ages16PlusAndTrustedFriends');
      break;
    case UniverseAudienceReachEnum.Ages13Plus:
      valueLabel = translate('Label.Ages13Plus');
      break;
    case UniverseAudienceReachEnum.Ages9Plus:
      valueLabel = translate('Label.Ages9Plus');
      break;
    case UniverseAudienceReachEnum.Ages5Plus:
      valueLabel = translate('Label.Ages5Plus');
      break;
    case UniverseAudienceReachEnum.AllAges:
    default:
      valueLabel = translate('Label.AllAges');
      break;
  }

  const description =
    universeAudienceReach !== UniverseAudienceReachEnum.PersonalUse &&
    universeAudienceReach !== UniverseAudienceReachEnum.Private
      ? translate('Description.MaturityRestrictionsApply')
      : undefined;

  return (
    <div className='flex flex-col gap-xlarge padding-xxlarge radius-medium bg-surface-100'>
      <div>
        <div className='flex items-center'>
          <div className='flex flex-col gap-xsmall grow-1 shrink-1'>
            <span className='text-caption-large content-system-neutral padding-bottom-xsmall'>
              {translate('Heading.CurrentReach')}
            </span>
            <span className='flex items-center gap-medium'>
              <Icon name='icon-regular-person-with-smaller-person' size='XLarge' />
              <span className='text-heading-small'>{valueLabel}</span>
            </span>
          </div>
        </div>
        {description && (
          <div className='grow-0 shrink-0 width-full content-system-neutral'>
            <p className='text-body-medium margin-none padding-top-small'>{description}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default OverallReachCard;
