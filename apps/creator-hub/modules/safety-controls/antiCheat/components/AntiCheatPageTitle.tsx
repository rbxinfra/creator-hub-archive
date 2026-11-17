import type { FC } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * The page title, shared with the Safety > Anti-cheat sidebar entry and breadcrumb. The layout only
 * renders string and `Translate` titles as a heading, so this renders its own, matching that style.
 */
const AntiCheatPageTitle: FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <h1 className='text-heading-large margin-none'>
      {tPendingTranslation(
        'Anti-cheat',
        'Title of the Anti-cheat page in an experience’s Safety section, where creators estimate and configure device trust–based anti-cheat. Also used for the sidebar entry and breadcrumb.',
        translationKey('Heading.AntiCheat', TranslationNamespace.Navigation),
      )}
    </h1>
  );
};

export default withTranslation(AntiCheatPageTitle, [TranslationNamespace.Navigation]);
