import { getHttpStatusFallbackTranslationKey } from '../../utils/getHttpStatusFallbackTranslationKey';
import { getErrorCodeFromHttpResponse } from '../utils/getErrorCodeFromHttpResponse';

export const CreatorAccountTooYoungTranslationKey = 'Error.CreatorAccountTooYoung';
const CreatorAccountTooYoungConfigurationErrorCode = 40;
const CreatorAccountTooYoungActivateErrorCode = 16;

export enum ConfigureUniverseErrorCode {
  InvalidUniverse = 1,
  InvalidUniversePermissions = 2,
  NameOrDescriptionRejected = 7,
  NameTooLong = 8,
  NoRootPlace = 12,
}

export const ConfigureUniverseErrorTranslationKeys: Readonly<Record<number, string>> = {
  [ConfigureUniverseErrorCode.InvalidUniverse]: 'Error.InvalidUniverse',
  [ConfigureUniverseErrorCode.InvalidUniversePermissions]: 'Error.InvalidUniversePermissions',
  [ConfigureUniverseErrorCode.NameOrDescriptionRejected]: 'Error.NameOrDescriptionRejected',
  [ConfigureUniverseErrorCode.NameTooLong]: 'Error.NameTooLong',
  [ConfigureUniverseErrorCode.NoRootPlace]: 'Error.NoRootPlace',
};

const getConfigureUniverseErrorTranslationKey = (error: unknown): string => {
  const code = getErrorCodeFromHttpResponse(error);

  if (code !== undefined) {
    const mapped = ConfigureUniverseErrorTranslationKeys[code];
    if (mapped !== undefined) {
      return mapped;
    }
  }

  return getHttpStatusFallbackTranslationKey(error);
};

export const getPublishErrorTranslationKey = (error: unknown): string => {
  const code = getErrorCodeFromHttpResponse(error);
  if (
    code === CreatorAccountTooYoungConfigurationErrorCode ||
    code === CreatorAccountTooYoungActivateErrorCode
  ) {
    return CreatorAccountTooYoungTranslationKey;
  }

  return getHttpStatusFallbackTranslationKey(error);
};

export default getConfigureUniverseErrorTranslationKey;
