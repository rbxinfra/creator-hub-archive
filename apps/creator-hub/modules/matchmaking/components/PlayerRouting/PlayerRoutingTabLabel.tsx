import type { FC } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

const PlayerRoutingTabLabel: FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <span>
      {tPendingTranslation(
        'Player Routing',
        'Tab on the Places page where creators choose which place each player starts in',
        translationKey('Heading.PlayerRouting', TranslationNamespace.Matchmaking),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
    </span>
  );
};

export default withTranslation(PlayerRoutingTabLabel, [TranslationNamespace.Matchmaking]);
