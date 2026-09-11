import type { FC } from 'react';
import { useRouter } from 'next/router';
import {
  AudienceReachNoticeKeyEnum,
  type GetUniverseAudienceReachResponseContentMaturity,
} from '@rbx/client-core-content-api/v1';
import { useTranslation } from '@rbx/intl';
import AudienceReachCard, { type CardMessage } from '../../v1/components/AudienceReachCard';
import { ExperienceQuestionnaireRoute } from '../../v1/constants/audienceReachConstants';

interface ContentRatingCardProps {
  contentMaturity: GetUniverseAudienceReachResponseContentMaturity;
  noticeKeys: AudienceReachNoticeKeyEnum[];
  universeId: string;
}

const ContentRatingCard: FC<ContentRatingCardProps> = ({
  contentMaturity,
  noticeKeys,
  universeId,
}) => {
  const { translate } = useTranslation();
  const router = useRouter();

  const questionnaireHref = `/dashboard/creations/experiences/${universeId}${ExperienceQuestionnaireRoute}`;
  const isUnrated = contentMaturity.isUnrated;

  const message: CardMessage | undefined = noticeKeys.includes(AudienceReachNoticeKeyEnum.Unrated)
    ? {
        severity: 'Error',
        title: translate('Heading.GameUnplayableUnrated'),
        description: translate('Description.GameUnplayableUnrated'),
      }
    : undefined;

  const valueLabel = isUnrated ? translate('Label.Unrated') : (contentMaturity.displayName ?? '');

  const description = isUnrated
    ? translate('Description.UnratedWarning')
    : contentMaturity.descriptors.length > 0
      ? contentMaturity.descriptors.join(', ')
      : undefined;

  return (
    <AudienceReachCard
      message={message}
      title={translate('Label.ExperienceContentRating')}
      value={valueLabel}
      description={description}
      action={{
        label: translate('Action.ViewQuestionnaire'),
        onClick: () => {
          void router.push(questionnaireHref);
        },
        variant: isUnrated ? 'Emphasis' : 'Standard',
      }}
    />
  );
};

export default ContentRatingCard;
