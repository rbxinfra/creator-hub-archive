import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatClientSessionPlaceOption } from '../utils/clientSessionFormatters';
import useSessionPlacesWithVersions, { EMPTY_SESSION_PLACES } from './useSessionPlacesWithVersions';

const useObservabilityPlaceOptions = (universeId: number | undefined) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { data, isLoading, isSuccess, isError, error, refetch } =
    useSessionPlacesWithVersions(universeId);
  const places = data ?? EMPTY_SESSION_PLACES;
  const placeIds = useMemo(() => Object.keys(places), [places]);
  const label = translate(translationKey('Label.Dimension.Place', TranslationNamespace.Analytics));
  const getPlaceLabel = useCallback(
    (placeId: string) => formatClientSessionPlaceOption(placeId, places, translationDependencies),
    [places, translationDependencies],
  );

  return {
    places,
    placeIds,
    label,
    getPlaceLabel,
    isLoading,
    isSuccess,
    isError,
    error,
    refetch,
  };
};

export default useObservabilityPlaceOptions;
