import type { FC } from 'react';
import { useMemo } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useObservabilityPlaceOptions from '@modules/universe-observability/hooks/useObservabilityPlaceOptions';
import DataCaptureSelectField from './DataCaptureSelectField';

type DataCapturePlaceSelectProps = {
  universeId: number;
  value: string;
  onChange: (value: string) => void;
};

const DataCapturePlaceSelect: FC<DataCapturePlaceSelectProps> = ({
  universeId,
  value,
  onChange,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { places, placeIds, label, getPlaceLabel, isLoading, isError, refetch } =
    useObservabilityPlaceOptions(universeId > 0 ? universeId : undefined);
  const isResolving = universeId <= 0 || isLoading;
  const loadErrorLabel = tPendingTranslation(
    'Could not load places. Try again.',
    'Error shown when place options fail to load for a data capture.',
    translationKey('Description.DataCapture.PlacesLoadFailed', TranslationNamespace.Analytics),
  );
  const retryLabel = translate(translationKey('Action.TryAgain', TranslationNamespace.Analytics));
  const noValuesLabel = translate(
    translationKey('Label.NoValuesAvailable', TranslationNamespace.Analytics),
  );
  const selectPlaceIds = useMemo(() => {
    if (value !== '' && places[value] === undefined) {
      return [...placeIds, value];
    }
    return placeIds;
  }, [placeIds, places, value]);
  const selectOptions = useMemo(
    () =>
      selectPlaceIds.map((placeId) => ({
        value: placeId,
        label: getPlaceLabel(placeId),
      })),
    [getPlaceLabel, selectPlaceIds],
  );

  const hasNoPlaces = !isResolving && !isError && selectOptions.length === 0;

  return (
    <div className='flex flex-col gap-small'>
      {isError ? (
        <Alert
          severity='Error'
          variant='Feedback'
          hasCloseAffordance={false}
          primaryActionLabel={retryLabel}
          onPrimaryAction={() => {
            void refetch();
          }}>
          {loadErrorLabel}
        </Alert>
      ) : null}
      <DataCaptureSelectField
        label={label}
        value={value}
        placeholder={hasNoPlaces ? noValuesLabel : undefined}
        options={selectOptions}
        isDisabled={isResolving || isError}
        onChange={onChange}
      />
    </div>
  );
};

export default DataCapturePlaceSelect;
