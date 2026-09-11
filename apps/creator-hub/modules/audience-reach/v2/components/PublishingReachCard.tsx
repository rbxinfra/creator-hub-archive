import type { FC } from 'react';
import { useState } from 'react';
import { useRouter } from 'next/router';
import {
  AudienceReachNoticeKeyEnum,
  CreatorTierEnum,
  type GetUniverseAudienceReachResponseCreatorReach,
} from '@rbx/client-core-content-api/v1';
import { Button, Dialog, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import AudienceReachCard, { type CardMessage } from '../../v1/components/AudienceReachCard';
import { PublishingPermissionsRoute } from '../../v1/constants/audienceReachConstants';

interface PublishingReachCardProps {
  creatorReach: GetUniverseAudienceReachResponseCreatorReach;
  noticeKeys: AudienceReachNoticeKeyEnum[];
}

const PublishingReachCard: FC<PublishingReachCardProps> = ({ creatorReach, noticeKeys }) => {
  const { translate } = useTranslation();
  const router = useRouter();
  const [showNonCreatorModal, setShowNonCreatorModal] = useState(false);

  let tierLabel = '';
  if (creatorReach.creatorTier === CreatorTierEnum.Everyone) {
    tierLabel = translate('Label.AllAges');
  }
  if (creatorReach.creatorTier === CreatorTierEnum.Trusted) {
    tierLabel = translate('Label.Ages16PlusAndTrustedFriends');
  }
  if (creatorReach.creatorTier === CreatorTierEnum.Private) {
    tierLabel = translate('Label.PersonalUse');
  }
  if (creatorReach.creatorTier === CreatorTierEnum.Blocked) {
    tierLabel = translate('Label.Private');
  }

  let message: CardMessage | undefined;
  if (noticeKeys.includes(AudienceReachNoticeKeyEnum.PublishingTierAtRisk)) {
    message = {
      severity: 'Warning',
      layout: 'Inline',
      title: translate('Heading.PublishingTierAtRisk'),
      description: translate('Description.PublishingTierAtRisk'),
    };
  } else if (noticeKeys.includes(AudienceReachNoticeKeyEnum.ExpandReach)) {
    message = {
      severity: 'Info',
      layout: 'Stacked',
      title: translate('Heading.ExpandYourReach'),
      description: translate('Description.PublishingReach'),
    };
  }

  const description =
    !message && creatorReach.creatorTier !== CreatorTierEnum.Everyone
      ? translate('Description.PublishingReach')
      : undefined;

  const showViewRequirements =
    noticeKeys.includes(AudienceReachNoticeKeyEnum.PublishingTierAtRisk) ||
    noticeKeys.includes(AudienceReachNoticeKeyEnum.ExpandReach);
  const actionLabel = showViewRequirements
    ? translate('Action.ViewRequirements')
    : translate('Action.Manage');

  const handleAction = () => {
    if (!creatorReach.canManage) {
      setShowNonCreatorModal(true);
      return;
    }
    void router.push(PublishingPermissionsRoute);
  };

  return (
    <>
      <AudienceReachCard
        message={message}
        title={
          creatorReach.isGroupOwned
            ? translate('Label.GroupPublishingReach')
            : translate('Label.YourPublishingReach')
        }
        value={tierLabel}
        description={description}
        action={{
          label: actionLabel,
          onClick: handleAction,
          variant: showViewRequirements ? 'Emphasis' : 'Standard',
        }}
      />
      <Dialog
        open={showNonCreatorModal}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setShowNonCreatorModal(false);
          }
        }}
        size='Small'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <div className='flex flex-col padding-large gap-medium'>
            <DialogTitle className='text-heading-small margin-none'>
              {translate('Heading.CannotManageReach')}
            </DialogTitle>
            <p className='text-body-medium margin-none'>
              {translate('Description.ReachOutToCreator')}
            </p>
            <div>
              <Button
                variant='Standard'
                size='Small'
                className='width-full'
                onClick={() => setShowNonCreatorModal(false)}>
                {translate('Action.Close')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PublishingReachCard;
