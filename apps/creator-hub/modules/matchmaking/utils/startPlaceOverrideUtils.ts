import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import type { StartPlaceFormValues } from '../types/StartPlaceFormValues';

export const USER_ID_PLACEHOLDER = '{UserId}';

export const START_PLACE_FIELD_MAX_LENGTH = 100;

const USER_ID_PLACEHOLDER_PATTERN = /\{UserId\}/gi;

/**
 * Mirrors matchmaking-api: a key template may contain `{UserId}` (matched case-insensitively) and no
 * other braces. A template without the placeholder is allowed, since every player then reads one
 * shared entry.
 */
export function hasOnlyUserIdPlaceholder(keyTemplate: string): boolean {
  const withoutPlaceholder = keyTemplate.replaceAll(USER_ID_PLACEHOLDER_PATTERN, '');
  return !withoutPlaceholder.includes('{') && !withoutPlaceholder.includes('}');
}

export function getStartPlaceFormValues(
  dataStoreLocation: DataStoreLocation | undefined,
): StartPlaceFormValues {
  return {
    dataStoreName: dataStoreLocation?.dataStoreName ?? '',
    keyTemplate: dataStoreLocation?.keyTemplate ?? '',
    valuePath: dataStoreLocation?.valuePath ?? '',
    scope: dataStoreLocation?.scope ?? '',
  };
}

export function toDataStoreLocation(values: StartPlaceFormValues): DataStoreLocation {
  const valuePath = values.valuePath.trim();
  const scope = values.scope.trim();
  return {
    dataStoreName: values.dataStoreName.trim(),
    keyTemplate: values.keyTemplate.trim(),
    ...(valuePath ? { valuePath } : {}),
    ...(scope ? { scope } : {}),
  };
}
