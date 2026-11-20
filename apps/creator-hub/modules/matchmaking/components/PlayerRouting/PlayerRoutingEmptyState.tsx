import type { FC } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

export type PlayerRoutingEmptyStateProps = {
  rootPlaceName: string;
  onSetUp: () => void;
};

const PlayerRoutingEmptyState: FC<PlayerRoutingEmptyStateProps> = ({ rootPlaceName, onSetUp }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <EmptyState
      title={tPendingTranslation(
        'Start players where they left off',
        'Heading on the Player Routing tab before a creator sets it up',
        translationKey('Heading.PlayerRoutingEmptyState', TranslationNamespace.Matchmaking),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
      description={tPendingTranslation(
        'Right now, everyone starts in {placeName}. Use a data store to send each player to the place you saved for them, like the last level they reached.',
        "Body text on the Player Routing tab before setup. {placeName} is the name of the experience's start place.",
        translationKey('Description.PlayerRoutingEmptyState', TranslationNamespace.Matchmaking),
        { placeName: rootPlaceName },
        { fallbackToEnglishWhenMissing: true },
      )}
      illustration='animations'>
      <Button variant='Emphasis' size='Medium' onClick={onSetUp}>
        {tPendingTranslation(
          'Set Up',
          'Button on the Player Routing tab that opens the setup form',
          translationKey('Action.SetUpPlayerRouting', TranslationNamespace.Matchmaking),
          undefined,
          { fallbackToEnglishWhenMissing: true },
        )}
      </Button>
    </EmptyState>
  );
};

export default PlayerRoutingEmptyState;
