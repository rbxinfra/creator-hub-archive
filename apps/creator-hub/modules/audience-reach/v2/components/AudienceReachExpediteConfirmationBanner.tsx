import type { FC } from 'react';
import {
  AudienceReachNoticeKeyEnum,
  type AudienceReachNoticeKeyEnum as AudienceReachNoticeKey,
} from '@rbx/client-core-content-api/v1';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export interface AudienceReachExpediteConfirmationBannerProps {
  universeId: number;
  noticeKey: AudienceReachNoticeKey;
}

const AudienceReachExpediteConfirmationBanner: FC<AudienceReachExpediteConfirmationBannerProps> = ({
  universeId,
  noticeKey,
}) => {
  const { translateWithNamespace } = useTranslation();

  if (noticeKey === AudienceReachNoticeKeyEnum.ExpeditedCompleted) {
    return (
      <Alert
        variant='Feedback'
        severity='Success'
        hasCloseAffordance={false}
        primaryActionLabel={translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Action.Settings',
        )}
        primaryActionHref={`/dashboard/creations/experiences/${universeId}/configure`}>
        <div className='flex min-width-0 items-center gap-xsmall'>
          <span className='text-label-medium'>
            {translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Heading.ExpeditedCompleteBanner',
            )}
          </span>
          <span>
            {translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.ExpeditedCompleteBanner',
            )}
          </span>
        </div>
      </Alert>
    );
  }

  return (
    <Alert variant='Feedback' severity='Success' hasCloseAffordance={false}>
      <div className='flex min-width-0 items-center gap-xsmall'>
        <span className='text-label-medium'>
          {translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Heading.ExpeditedPendingBanner',
          )}
        </span>
        <span>
          {translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.ExpeditedPendingBannerV2',
          )}
        </span>
      </div>
    </Alert>
  );
};

export default AudienceReachExpediteConfirmationBanner;
