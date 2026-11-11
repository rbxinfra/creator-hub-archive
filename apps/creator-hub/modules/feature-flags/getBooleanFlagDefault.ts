import { generatedFlags } from '@generated/flags/allFlags';

type TGeneratedFlag = (typeof generatedFlags)[number]['flag'];

/** The YAML `defaultValue` that `@rbx/flags` resolves to when a flag fetch fails. */
export default function getBooleanFlagDefault(flag: TGeneratedFlag): boolean {
  const defaultValue = generatedFlags.find((item) => item.flag === flag)?.metadata.defaultValue;
  if (typeof defaultValue !== 'boolean') {
    throw new TypeError('getBooleanFlagDefault: flag is not a generated boolean flag');
  }
  return defaultValue;
}
