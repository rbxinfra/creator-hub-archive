import type { FC } from 'react';
import { useRouter } from 'next/router';
import { AudienceReachNoticeKeyEnum } from '@rbx/client-core-content-api/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import ReachSection from '../../v1/components/ReachSection';
import RestrictedExperienceBanner from '../../v1/components/RestrictedExperienceBanner';
import { useUniverseAudienceReach } from '../hooks/useUniverseAudienceReach';
import AudienceReachExpediteConfirmationBanner from './AudienceReachExpediteConfirmationBanner';
import ContentRatingCard from './ContentRatingCard';
import ExcludeFromRecommendationsToggle from './ExcludeFromRecommendationsToggle';
import HighlyEngagedPlayersCard from './HighlyEngagedPlayersCard';
import OverallReachCard from './OverallReachCard';
import PublishingFeeCard from './PublishingFeeCard';
import PublishingReachCard from './PublishingReachCard';
import UnderReviewBanner from './UnderReviewBanner';

const AudienceReachV2: FC = () => {
  const { translate } = useTranslation();
  const router = useRouter();
  const { gameDetails, isLoadingGame, isErrorLoadingGame } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const { data, isLoading, isError } = useUniverseAudienceReach(universeId);

  if (isError || isErrorLoadingGame) {
    return (
      <FailureView
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={() => router.reload()}
      />
    );
  }

  if (isLoading || isLoadingGame || !data) {
    return <PageLoading />;
  }

  const noticeKeys = data.notices.map(({ key }) => key);
  const expeditedNotice = noticeKeys.includes(AudienceReachNoticeKeyEnum.ExpeditedCompleted)
    ? AudienceReachNoticeKeyEnum.ExpeditedCompleted
    : noticeKeys.includes(AudienceReachNoticeKeyEnum.ExpeditedPending)
      ? AudienceReachNoticeKeyEnum.ExpeditedPending
      : null;

  return (
    <div className='flex flex-col gap-xxlarge'>
      {expeditedNotice ? (
        <AudienceReachExpediteConfirmationBanner
          universeId={universeId}
          noticeKey={expeditedNotice}
        />
      ) : null}
      {noticeKeys.includes(AudienceReachNoticeKeyEnum.UnderReview) ? <UnderReviewBanner /> : null}
      <RestrictedExperienceBanner
        isRestricted={noticeKeys.includes(AudienceReachNoticeKeyEnum.Restricted)}
        isDiscoveryBlocked={noticeKeys.includes(AudienceReachNoticeKeyEnum.DiscoveryBlocked)}
      />
      <p className='text-body-medium margin-none'>
        {translate('Description.AudienceReach', {
          experienceName: gameDetails?.name ?? '',
        })}
      </p>
      <div className='flex flex-col gap-xlarge'>
        <OverallReachCard
          universeAudienceReach={data.universeAudienceReach}
          universeId={universeId}
          canManage={data.creatorReach.canManage}
          isGroupOwned={data.creatorReach.isGroupOwned}
          isUnrated={data.contentMaturity.isUnrated}
        />
        <ExcludeFromRecommendationsToggle
          universeId={universeId}
          canManage={data.creatorReach.canManage}
        />
      </div>
      <ReachSection heading={translate('Heading.AccountReach')}>
        <PublishingReachCard creatorReach={data.creatorReach} noticeKeys={noticeKeys} />
      </ReachSection>
      <ReachSection heading={translate('Heading.ExperienceReach')}>
        <ContentRatingCard
          contentMaturity={data.contentMaturity}
          noticeKeys={noticeKeys}
          universeId={String(universeId)}
        />
        <PublishingFeeCard
          creatorReach={data.creatorReach}
          contentMaturity={data.contentMaturity}
          refundablePublishingFee={data.refundablePublishingFee}
          expeditedPublishingFee={data.expeditedPublishingFee}
          noticeKeys={noticeKeys}
        />
        <HighlyEngagedPlayersCard
          highlyEngagedPlayers={data.highlyEngagedPlayers}
          noticeKeys={noticeKeys}
        />
      </ReachSection>
    </div>
  );
};

export default withTranslation(AudienceReachV2, [
  TranslationNamespace.AudienceReach,
  TranslationNamespace.PublicPublish,
  TranslationNamespace.Navigation,
]);
