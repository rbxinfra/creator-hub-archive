import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import type { StartPlaceFormValues } from '../types/StartPlaceFormValues';

export const USER_ID_PLACEHOLDER = '{UserId}';

export const START_PLACE_FIELD_MAX_LENGTH = 100;

export const MAX_TEST_USER_IDS = 10;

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

/**
 * Mirrors matchmaking-api, which only takes a place for new players when the key template has
 * `{UserId}`. Without it, every player reads one shared entry, so nothing tells new players apart.
 */
export function hasUserIdPlaceholder(keyTemplate: string): boolean {
  return keyTemplate.toLowerCase().includes(USER_ID_PLACEHOLDER.toLowerCase());
}

export function getStartPlaceFormValues(
  dataStoreLocation: DataStoreLocation | undefined,
  newPlayerPlaceId: number | undefined,
): StartPlaceFormValues {
  return {
    dataStoreName: dataStoreLocation?.dataStoreName ?? '',
    keyTemplate: dataStoreLocation?.keyTemplate ?? '',
    valuePath: dataStoreLocation?.valuePath ?? '',
    scope: dataStoreLocation?.scope ?? '',
    newPlayerPlaceId: newPlayerPlaceId ?? null,
  };
}

/** Mirrors the customization service, which fills in every `{UserId}`, matched case-insensitively. */
export function getDataStoreKey(keyTemplate: string, userId: number): string {
  return keyTemplate.replaceAll(USER_ID_PLACEHOLDER_PATTERN, String(userId));
}

/**
 * Reads user IDs separated by commas or spaces, dropping repeats. Returns undefined unless there are
 * 1 to {@link MAX_TEST_USER_IDS} IDs and each is a positive whole number.
 */
export function parseTestUserIds(text: string): number[] | undefined {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (!parts.every((part) => /^\d+$/.test(part))) {
    return undefined;
  }
  const userIds = [...new Set(parts.map(Number))];
  const isValid =
    userIds.length > 0 &&
    userIds.length <= MAX_TEST_USER_IDS &&
    userIds.every((userId) => userId > 0 && Number.isSafeInteger(userId));
  return isValid ? userIds : undefined;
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
