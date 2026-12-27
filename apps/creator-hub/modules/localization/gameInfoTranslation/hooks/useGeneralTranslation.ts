import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  GameIconResponse,
  GameNameAndDescriptionResponse,
  GameThumbnailsResponse,
} from '@modules/clients/gameInternationalization';
import { useMetricsMonitoring } from '@modules/miscellaneous/metricsMonitoring';
import useEntryManagementMetadata from '../../translation/hooks/useEntryManagementMetadata';

type GameInfoTranslationResponse =
  | GameNameAndDescriptionResponse
  | GameIconResponse
  | GameThumbnailsResponse;
type GameInfoTranslation<TResponse extends GameInfoTranslationResponse> = NonNullable<
  TResponse['data']
>[number];

const useGeneralTranslation = <TResponse extends GameInfoTranslationResponse>(
  getGameInfoTranslation: (request: { gameId: number }) => Promise<TResponse>,
) => {
  const { gameId, currentLanguageOrLocaleCode, activeTranslationTarget, sourceLanguageCode } =
    useEntryManagementMetadata();
  const { error } = useMetricsMonitoring();
  const [translationResponse, setTranslationResponse] = useState<TResponse | null>(null);
  const [isTranslationLoading, setIsTranslationLoading] = useState<boolean>(false);
  const [fetchDataError, setFetchDataError] = useState<Error | null>(null);

  const getTranslation = useCallback(async () => {
    try {
      if (!gameId) {
        throw new Error('Game Id is null');
      }
      setIsTranslationLoading(true);
      const response = await getGameInfoTranslation({ gameId });
      setTranslationResponse(response);
    } catch (e) {
      if (e instanceof Error) {
        error(e.message);
        setFetchDataError(e);
      }
    } finally {
      setIsTranslationLoading(false);
    }
  }, [gameId, getGameInfoTranslation, error]);

  const getTranslationFromResponse = useCallback(
    (response: TResponse, languageCode: string | null): GameInfoTranslation<TResponse> | null => {
      const translations: GameInfoTranslation<TResponse>[] | undefined = response.data;
      return (
        translations?.find((innerTranslation) => innerTranslation.languageCode === languageCode) ??
        null
      );
    },
    [],
  );

  const translation = useMemo(() => {
    if (translationResponse) {
      return getTranslationFromResponse(translationResponse, currentLanguageOrLocaleCode);
    }
    return undefined;
  }, [translationResponse, getTranslationFromResponse, currentLanguageOrLocaleCode]);

  const sourceText = useMemo(() => {
    if (translationResponse) {
      return getTranslationFromResponse(translationResponse, sourceLanguageCode);
    }
    return null;
  }, [translationResponse, getTranslationFromResponse, sourceLanguageCode]);

  // Global translation represents the translation for the global locale if a language contains different locales,
  // otherwise it represents the translation for the language
  const globalTranslation = useMemo(() => {
    if (translationResponse) {
      return getTranslationFromResponse(
        translationResponse,
        activeTranslationTarget?.languageCode ?? null,
      );
    }
    return null;
  }, [translationResponse, getTranslationFromResponse, activeTranslationTarget?.languageCode]);

  useEffect(() => {
    if (gameId) {
      // oxlint-disable-next-line react/set-state-in-effect -- fetches when gameId changes and sets the loading flag as the request starts; moving this hook to react-query would remove the effect
      void getTranslation();
    }
  }, [gameId, getTranslation]);

  return {
    isTranslationLoading,
    translation,
    sourceText,
    globalTranslation,
    fetchDataError,
    getTranslation,
  };
};

export default useGeneralTranslation;
