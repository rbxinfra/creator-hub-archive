import type { FC } from 'react';
import { Badge } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import usePlayerRoutingNewBadge from '../../hooks/usePlayerRoutingNewBadge';

const PlayerRoutingTabLabel: FC = () => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { isShown: isNewBadgeShown } = usePlayerRoutingNewBadge();

  const label = tPendingTranslation(
    'Player Routing',
    'Tab on the Places page where creators choose which place each player starts in',
    translationKey('Heading.PlayerRouting', TranslationNamespace.Matchmaking),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );

  if (!isNewBadgeShown) {
    return <span>{label}</span>;
  }

  return (
    <span className='flex items-center gap-small'>
      <span>{label}</span>
      <span className='flex'>
        <Badge
          label={translation.translateWithNamespace(TranslationNamespace.Navigation, 'Label.New')}
          variant='Emphasis'
          size='Small'
          shape='Box'
        />
      </span>
    </span>
  );
};

export default withTranslation(PlayerRoutingTabLabel, [
  TranslationNamespace.Matchmaking,
  TranslationNamespace.Navigation,
]);
