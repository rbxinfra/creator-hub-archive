import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  ComputeFunctionTriggerTypes,
  ConfigFileName,
  DefaultEntrypoint,
  ScriptFileExtension,
} from '../constants/computeFunctionConstants';
import type { ComputeFunctionTriggerType } from '../constants/computeFunctionConstants';
import type { ComputeFunctionBundle, ComputeFunctionConfig } from '../types/ComputeFunction';

export class ComputeFunctionBundleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ComputeFunctionBundleError';
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTriggerType = (value: unknown): value is ComputeFunctionTriggerType =>
  ComputeFunctionTriggerTypes.some((type) => type === value);

export const parseComputeFunctionConfig = (json: string): ComputeFunctionConfig => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new ComputeFunctionBundleError(`${ConfigFileName} is not valid JSON`);
  }
  if (!isRecord(parsed) || !isRecord(parsed.trigger)) {
    throw new ComputeFunctionBundleError(`${ConfigFileName} is missing trigger`);
  }
  const { universeId, entrypoint, trigger, apiKeySecretName, enabled } = parsed;
  if (typeof universeId !== 'number' || !Number.isInteger(universeId) || universeId < 1) {
    throw new ComputeFunctionBundleError(`${ConfigFileName} has an invalid universeId`);
  }
  if (entrypoint !== undefined && typeof entrypoint !== 'string') {
    throw new ComputeFunctionBundleError(`${ConfigFileName} has an invalid entrypoint`);
  }
  if (!isTriggerType(trigger.type) || typeof trigger.queueName !== 'string') {
    throw new ComputeFunctionBundleError(`${ConfigFileName} has an invalid trigger`);
  }
  if (apiKeySecretName !== undefined && typeof apiKeySecretName !== 'string') {
    throw new ComputeFunctionBundleError(`${ConfigFileName} has an invalid apiKeySecretName`);
  }
  if (enabled !== undefined && typeof enabled !== 'boolean') {
    throw new ComputeFunctionBundleError(`${ConfigFileName} has an invalid enabled flag`);
  }
  return {
    universeId,
    entrypoint,
    trigger: { type: trigger.type, queueName: trigger.queueName },
    ...(apiKeySecretName !== undefined ? { apiKeySecretName } : {}),
    // A missing key means disabled, matching the processor (bundle-format.md).
    enabled: enabled === true,
  };
};

export const getEntrypoint = (config: ComputeFunctionConfig): string =>
  config.entrypoint ?? DefaultEntrypoint;

export const isComputeFunctionEnabled = (config: ComputeFunctionConfig): boolean => config.enabled;

/** Unzips a ComputeFunction bundle into its config, entrypoint source, and other modules. */
export const parseComputeFunctionBundle = (data: Uint8Array): ComputeFunctionBundle => {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data);
  } catch {
    throw new ComputeFunctionBundleError('Bundle is not a valid zip archive');
  }

  const configFile = files[ConfigFileName];
  if (!configFile) {
    throw new ComputeFunctionBundleError(`Bundle is missing ${ConfigFileName}`);
  }
  const config = parseComputeFunctionConfig(strFromU8(configFile));
  const entrypoint = getEntrypoint(config);
  const entrypointFile = files[entrypoint];
  if (!entrypointFile) {
    throw new ComputeFunctionBundleError(`Bundle is missing entrypoint ${entrypoint}`);
  }

  const modules: Record<string, string> = {};
  Object.entries(files).forEach(([fileName, contents]) => {
    if (fileName !== entrypoint && fileName.endsWith(ScriptFileExtension)) {
      modules[fileName] = strFromU8(contents);
    }
  });

  return { config, code: strFromU8(entrypointFile), modules };
};

/** Zips a ComputeFunction bundle in the layout the assets processor expects. */
export const buildComputeFunctionBundle = ({
  config,
  code,
  modules,
}: ComputeFunctionBundle): Uint8Array => {
  const entrypoint = getEntrypoint(config);
  const files: Record<string, Uint8Array> = {};
  Object.entries(modules).forEach(([fileName, contents]) => {
    if (fileName !== entrypoint) {
      files[fileName] = strToU8(contents);
    }
  });
  files[entrypoint] = strToU8(code);
  files[ConfigFileName] = strToU8(JSON.stringify(config, null, 2));
  return zipSync(files);
};

export const getBundleUncompressedSize = ({ config, code, modules }: ComputeFunctionBundle) =>
  [code, JSON.stringify(config, null, 2), ...Object.values(modules)].reduce(
    (total, contents) => total + strToU8(contents).length,
    0,
  );
