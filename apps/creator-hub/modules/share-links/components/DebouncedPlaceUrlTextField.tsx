import type { FunctionComponent } from 'react';
import { useState, useCallback, useRef } from 'react';
import { IconButton, ProgressCircle, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import gamesClient from '@modules/clients/games';
import type { TExperience } from '@modules/home/providers/ExperienceProvider';
import { useDebouncedFunction } from '@modules/miscellaneous/hooks/useDebouncedFunction';
import { SearchDebounceMilliseconds } from '../constants/shareLinkConstants';
import parseGameUrl from './parseGameUrl';

export interface DebouncedPlaceUrlTextFieldProps {
  setExperience: (value?: TExperience) => void;
  getUniverseId: (placeId: number) => Promise<number | null>;
  defaultValue?: string;
  setError?: (error?: string) => void;
  error?: boolean;
}

const DebouncedPlaceUrlTextField: FunctionComponent<DebouncedPlaceUrlTextFieldProps> = ({
  setExperience,
  getUniverseId,
  defaultValue,
  setError,
  error,
}) => {
  const { translate } = useTranslation();

  const [loading, setLoading] = useState<boolean>(false);
  const [inputValue, setInputValue] = useState<string>(defaultValue ?? '');

  const cacheRef = useRef<{ [key: number]: TExperience }>({});

  const validateUrl = useCallback(
    async (placeUrl: string) => {
      if (!placeUrl || placeUrl.length === 0) {
        setExperience(undefined);
        setError?.(undefined);
        return;
      }

      try {
        const parsedPlaceId = parseGameUrl(placeUrl);
        if (!parsedPlaceId) {
          setExperience(undefined);
          setError?.(translate('Label.InvalidExperienceUrl'));
          return;
        }

        if (cacheRef.current[parsedPlaceId]) {
          setExperience(cacheRef.current[parsedPlaceId]);
          setError?.(undefined);
          return;
        }

        setLoading(true);

        const uId = await getUniverseId(parsedPlaceId);

        if (!uId) {
          setExperience(undefined);
          setError?.(translate('Label.InvalidExperienceUrl'));
          return;
        }

        const gameDetailsResponse = await gamesClient.getDetails([uId]);
        const gameDetails = gameDetailsResponse.data?.[0];
        if (gameDetails?.id === undefined) {
          setExperience(undefined);
          setError?.(translate('Label.InvalidExperienceUrl'));
          return;
        }

        const gameDetailsAsExperience: TExperience = {
          id: gameDetails.id,
          name: gameDetails.name,
          description: gameDetails.description,
          rootPlaceId: gameDetails.rootPlaceId,
        };
        cacheRef.current[parsedPlaceId] = gameDetailsAsExperience;
        setExperience(gameDetailsAsExperience);
        setError?.(undefined);
      } catch {
        setExperience(undefined);
        setError?.(translate('Label.InvalidExperienceUrl'));
      } finally {
        setLoading(false);
      }
    },
    [getUniverseId, setError, setExperience, translate],
  );

  const [debouncedValidateUrl, cancelValidateUrl, validateUrlTimeoutRef] = useDebouncedFunction(
    (placeUrl: string) => {
      void validateUrl(placeUrl);
    },
    SearchDebounceMilliseconds,
  );

  const validateUrlNow = useCallback(
    (placeUrl: string) => {
      cancelValidateUrl();
      void validateUrl(placeUrl);
    },
    [cancelValidateUrl, validateUrl],
  );

  // An emptied field is cleared right away, so a quick submit can't keep the removed experience.
  const onChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const placeUrl = event.target.value.trim();
      setInputValue(event.target.value);
      if (placeUrl === '') {
        validateUrlNow('');
      } else {
        debouncedValidateUrl(placeUrl);
      }
    },
    [debouncedValidateUrl, validateUrlNow],
  );

  const flushValidateUrl = useCallback(() => {
    if (validateUrlTimeoutRef.current !== null) {
      validateUrlNow(inputValue.trim());
    }
  }, [inputValue, validateUrlNow, validateUrlTimeoutRef]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        flushValidateUrl();
      }
    },
    [flushValidateUrl],
  );

  const clear = useCallback(() => {
    setInputValue('');
    validateUrlNow('');
  }, [validateUrlNow]);

  let trailing: React.ReactNode;
  if (loading) {
    trailing = (
      <ProgressCircle variant='Indeterminate' size='Small' ariaLabel={translate('Label.Loading')} />
    );
  } else if (inputValue.length > 0) {
    trailing = (
      <IconButton
        icon='icon-regular-x'
        size='Small'
        variant='Utility'
        ariaLabel={translate('Action.ClearExperienceUrl')}
        onClick={clear}
      />
    );
  }

  return (
    <TextInput
      size='Large'
      value={inputValue}
      onChange={onChange}
      onBlur={flushValidateUrl}
      onKeyDown={onKeyDown}
      hasError={error}
      label={translate('Label.ExperienceUrlOptional')}
      id='experience-url'
      data-testid='experience-url'
      placeholder={translate('Label.ExperienceUrlPlaceHolder')}
      type='text'
      leadingIconName='icon-regular-magnifying-glass'
      trailingIconNode={trailing}
    />
  );
};

export default DebouncedPlaceUrlTextField;
