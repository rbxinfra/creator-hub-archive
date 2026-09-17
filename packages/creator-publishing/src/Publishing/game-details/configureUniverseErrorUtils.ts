export const UnknownErrorTranslationKey = 'Error.UnknownError';

enum ConfigureUniverseErrorCode {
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
  if (error instanceof Error && error.cause !== undefined) {
    return getConfigureUniverseErrorTranslationKey(error.cause);
  }

  if (typeof error !== 'object' || error === null || !('errors' in error)) {
    return UnknownErrorTranslationKey;
  }

  const errors: unknown = error.errors;
  if (!Array.isArray(errors)) {
    return UnknownErrorTranslationKey;
  }

  const firstError: unknown = errors[0];
  if (typeof firstError !== 'object' || firstError === null || !('code' in firstError)) {
    return UnknownErrorTranslationKey;
  }

  const code: unknown = firstError.code;
  if (typeof code !== 'number') {
    return UnknownErrorTranslationKey;
  }

  return ConfigureUniverseErrorTranslationKeys[code] ?? UnknownErrorTranslationKey;
};

export default getConfigureUniverseErrorTranslationKey;
