import { Alert } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ALERT_CENTER_CLASS } from '../constants/presetChatConstants';
import type { PresetStatus } from '../types';

const openGuidelinesDoc = () => {
  window.open('https://create.roblox.com/docs/chat/preset-system-guidelines', '_blank');
};

type PublishStatusBannerProps = {
  overallStatus: PresetStatus;
};

// TODO (EXPR-4049): Add error banner for publish failures (rate limit, server errors)
export function PublishStatusBanner({ overallStatus }: PublishStatusBannerProps) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);

  if (overallStatus === 'PUBLISHING') {
    return (
      <Alert
        severity='Info'
        variant='Feedback'
        hasCloseAffordance={false}
        className={ALERT_CENTER_CLASS}
        primaryActionLabel={translate('Action.LearnMore')}
        onPrimaryAction={openGuidelinesDoc}>
        {translate('Info.Publishing')}
      </Alert>
    );
  }

  if (overallStatus === 'REVOKED_SAFETY') {
    return (
      <Alert
        severity='Warning'
        variant='Feedback'
        hasCloseAffordance={false}
        className={ALERT_CENTER_CLASS}
        primaryActionLabel={translate('Action.LearnMore')}
        onPrimaryAction={openGuidelinesDoc}>
        {translate('Info.ContentRulesChanged')}
      </Alert>
    );
  }

  if (overallStatus === 'FAILED_PUBLISH') {
    return (
      <Alert
        severity='Error'
        variant='Feedback'
        hasCloseAffordance={false}
        className={ALERT_CENTER_CLASS}
        primaryActionLabel={translate('Action.LearnMore')}
        onPrimaryAction={openGuidelinesDoc}>
        {translate('Error.FailedPublish')}
      </Alert>
    );
  }

  return null;
}
