import type { FC } from 'react';
import { useMemo } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useObservabilityPlaceOptions from '@modules/universe-observability/hooks/useObservabilityPlaceOptions';
import DataCaptureSelectField from './DataCaptureSelectField';

/**
 * The first option, which clears the place. A dropdown option can't have an empty value, and this
 * token can't be a place id. Same idea as the session browser place filter's blank option.
 */
const NO_PLACE_VALUE = '_$_EMPTY_$_';

type DataCapturePlaceSelectProps = {
  universeId: number;
  /** A place id, or `''` when no place is selected. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

const DataCapturePlaceSelect: FC<DataCapturePlaceSelectProps> = ({
  universeId,
  value,
  onChange,
  error,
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
  const selectOptionLabel = translate(
    translationKey(
      'ServerListTable.Filter.Dropdown.Placeholder',
      TranslationNamespace.ServerManagement,
    ),
  );
  const selectPlaceIds = useMemo(() => {
    if (value !== '' && places[value] === undefined) {
      return [...placeIds, value];
    }
    return placeIds;
  }, [placeIds, places, value]);
  const selectOptions = useMemo(
    () => [
      { value: NO_PLACE_VALUE, label: selectOptionLabel },
      ...selectPlaceIds.map((placeId) => ({
        value: placeId,
        label: getPlaceLabel(placeId),
      })),
    ],
    [getPlaceLabel, selectOptionLabel, selectPlaceIds],
  );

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
        value={value === '' ? NO_PLACE_VALUE : value}
        options={selectOptions}
        isDisabled={isResolving || isError}
        error={error}
        onChange={(nextValue) => {
          onChange(nextValue === NO_PLACE_VALUE ? '' : nextValue);
        }}
      />
    </div>
  );
};

export default DataCapturePlaceSelect;
