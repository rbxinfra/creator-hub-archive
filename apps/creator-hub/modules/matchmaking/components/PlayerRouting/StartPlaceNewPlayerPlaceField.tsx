import type { FC, Ref } from 'react';
import { useMemo } from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import {
  type ExperiencePlace,
  useExperiencePlacesQuery,
} from '../../hooks/useExperiencePlacesQuery';

const NO_PLACES: ExperiencePlace[] = [];

export type StartPlaceNewPlayerPlaceFieldProps = {
  ref?: Ref<HTMLButtonElement>;
  universeId: number;
  rootPlaceId: number;
  rootPlaceName: string;
  // Null when players with nothing saved start in the start place.
  value: number | null;
  onChange: (newPlayerPlaceId: number | null) => void;
  onBlur: () => void;
  error?: string;
  isDisabled: boolean;
};

const StartPlaceNewPlayerPlaceField: FC<StartPlaceNewPlayerPlaceFieldProps> = ({
  ref,
  universeId,
  rootPlaceId,
  rootPlaceName,
  value,
  onChange,
  onBlur,
  error,
  isDisabled,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { data: places = NO_PLACES, isError } = useExperiencePlacesQuery(universeId);

  const otherPlaces = useMemo(() => {
    const listed = places.filter(({ placeId }) => placeId !== rootPlaceId);
    // Keep the chosen place even when the list leaves it out, like when the list fails to load.
    // The start place already has its own choice.
    if (value && value !== rootPlaceId && !listed.some(({ placeId }) => placeId === value)) {
      listed.push({ placeId: value, name: String(value) });
    }
    return listed;
  }, [places, rootPlaceId, value]);

  const startPlaceOption = tPendingTranslation(
    '{placeName} (start place)',
    "Choice in the new player start place field of the Player Routing setup form that starts new players in the experience's start place. {placeName} is the name of the start place.",
    translationKey('Label.StartPlaceStartPlaceOption', TranslationNamespace.Matchmaking),
    { placeName: rootPlaceName },
    { fallbackToEnglishWhenMissing: true },
  );
  let hint: string = tPendingTranslation(
    "Where players start when nothing is saved for them yet, usually because it's their first time playing.",
    'Helper text under the new player start place field in the Player Routing setup form',
    translationKey('Description.StartPlaceNewPlayerPlace', TranslationNamespace.Matchmaking),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );
  if (error) {
    hint = error;
  } else if (isError) {
    hint = tPendingTranslation(
      "Couldn't load this experience's places. Try again.",
      "Shown under the new player start place field of the Player Routing setup form when loading the experience's places fails",
      translationKey('Error.StartPlacePlacesLoad', TranslationNamespace.Matchmaking),
      undefined,
      { fallbackToEnglishWhenMissing: true },
    );
  }

  return (
    <Dropdown
      ref={ref}
      size='Large'
      label={tPendingTranslation(
        'New player start place',
        'Label of the field in the Player Routing setup form where creators choose where players start when nothing is saved for them yet',
        translationKey('Label.StartPlaceNewPlayerPlace', TranslationNamespace.Matchmaking),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
      value={String(value ?? rootPlaceId)}
      placeholder={startPlaceOption}
      isDisabled={isDisabled}
      hasError={!!error}
      hint={hint}
      onValueChange={(selected) => {
        const placeId = Number(selected);
        // Starting new players in the start place is the same as having no place for new players.
        onChange(placeId && placeId !== rootPlaceId ? placeId : null);
      }}
      // The dropdown has no blur event, so closing the menu counts as leaving the field.
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onBlur();
        }
      }}>
      <Menu>
        <MenuItem value={String(rootPlaceId)} title={startPlaceOption} />
        {otherPlaces.map(({ placeId, name }) => (
          <MenuItem key={placeId} value={String(placeId)} title={name} />
        ))}
      </Menu>
    </Dropdown>
  );
};

export default StartPlaceNewPlayerPlaceField;
