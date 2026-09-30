import ConfigureUniverseErrorCodes from '@modules/clients/develop/enums/ConfigureUniverseErrorCodes';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { getEnumKeyByValue } from '@modules/miscellaneous/utils/enumUtils';

const UnknownErrorKey = 'Error.UnknownError';
const ConfigureItemErrorKeys = [
  'Error.PromotionalTextRejected',
  'Error.PromotionalTextSafetyUnavailable',
] as const;
type TConfigureItemErrorKey = (typeof ConfigureItemErrorKeys)[number];
const ConfigureItemErrorKeySet = new Set<string>(ConfigureItemErrorKeys);

export const getConfigureUniverseErrorKey = async (error: unknown): Promise<string> => {
  const parsedError = await tryParseResponseError(error);
  const nameOfError = getEnumKeyByValue(ConfigureUniverseErrorCodes, parsedError?.code);
  return nameOfError === null ? UnknownErrorKey : `Error.${nameOfError}`;
};

export const isConfigureItemErrorKey = (errorKey: string): errorKey is TConfigureItemErrorKey =>
  ConfigureItemErrorKeySet.has(errorKey);
