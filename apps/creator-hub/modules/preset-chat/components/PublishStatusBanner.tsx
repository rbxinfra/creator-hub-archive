import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { PresetStatus } from '../types';

const openGuidelinesDoc = () => {
  window.open('https://create.roblox.com/docs/chat/preset-system-guidelines', '_blank');
};

type PublishStatusBannerProps = {
  overallStatus: PresetStatus;
};

// TODO (EXPR-4049): Add error banner for publish failures (rate limit, server errors)
export function PublishStatusBanner({ overallStatus }: PublishStatusBannerProps) {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  if (overallStatus === 'PUBLISHING') {
    return (
      <Alert
        severity='Info'
        variant='Feedback'
        hasCloseAffordance={false}
        primaryActionLabel={tPendingTranslation(
          'Learn more',
          'A link to the Preset system guidelines.',
          translationKey('Action.LearnMore', TranslationNamespace.PresetChat),
        )}
        onPrimaryAction={openGuidelinesDoc}>
        {tPendingTranslation(
          'Your Quick Words are being reviewed.',
          'Info banner shown while Quick Words are being published',
          translationKey('Info.Publishing', TranslationNamespace.PresetChat),
        )}
      </Alert>
    );
  }

  if (overallStatus === 'REVOKED_SAFETY') {
    return (
      <Alert
        severity='Warning'
        variant='Feedback'
        hasCloseAffordance={false}
        className='[&>div:nth-child(2)>div:first-child]:self-center'
        primaryActionLabel={tPendingTranslation(
          'Learn more',
          'A link to the Preset system guidelines.',
          translationKey('Action.LearnMore', TranslationNamespace.PresetChat),
        )}
        onPrimaryAction={openGuidelinesDoc}>
        {tPendingTranslation(
          'Our content rules have changed. Some of your Quick Words are no longer approved. Rewrite or delete those and publish again. Until then, your game will use Roblox default Quick Words.',
          "Warning banner shown when content rules change and the creator's custom presets are no longer approved",
          translationKey('Info.ContentRulesChanged', TranslationNamespace.PresetChat),
        )}
      </Alert>
    );
  }

  if (overallStatus === 'FAILED_PUBLISH') {
    return (
      <Alert
        severity='Error'
        variant='Feedback'
        hasCloseAffordance={false}
        primaryActionLabel={tPendingTranslation(
          'Learn more',
          'A link to the Preset system guidelines.',
          translationKey('Action.LearnMore', TranslationNamespace.PresetChat),
        )}
        onPrimaryAction={openGuidelinesDoc}>
        {tPendingTranslation(
          "Some of your Quick Words weren't approved. Rewrite or delete those and publish again.",
          'Banner shown when some Quick Words fail safety review after publishing',
          translationKey('Error.FailedPublish', TranslationNamespace.PresetChat),
        )}
      </Alert>
    );
  }

  return null;
}
