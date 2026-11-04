import { useMemo } from 'react';
import {
  RAQIV2Dimension,
  RAQIV2OperatingSystem,
  RAQIV2Platform,
} from '@rbx/creator-hub-analytics-config';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';

export type ObservabilityEnumDimension =
  | typeof RAQIV2Dimension.Platform
  | typeof RAQIV2Dimension.OperatingSystem;

export type ObservabilitySelectOption = {
  value: string;
  label: string;
};

export type ConvertObservabilityOptions = (
  options: readonly ObservabilitySelectOption[],
) => readonly ObservabilitySelectOption[];

const valuesOf = <T extends Record<string, string>>(enumObject: T): Array<T[keyof T]> =>
  Object.keys(enumObject)
    .filter((key): key is keyof T & string => key in enumObject)
    .map((key) => enumObject[key]);

const DIMENSION_VALUES: Record<ObservabilityEnumDimension, readonly string[]> = {
  [RAQIV2Dimension.Platform]: valuesOf(RAQIV2Platform),
  [RAQIV2Dimension.OperatingSystem]: valuesOf(RAQIV2OperatingSystem),
};

const useObservabilityDimensionOptions = (
  dimension: ObservabilityEnumDimension,
  convertOptions?: ConvertObservabilityOptions,
) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const renderer = getDimensionRenderer(dimension);
  const label = translationDependencies.translate(renderer.name);
  const options = useMemo(() => {
    const builtOptions = DIMENSION_VALUES[dimension].map((value) => ({
      value,
      label: renderer.getBreakdownValueName({ value }, translationDependencies),
    }));
    return convertOptions === undefined ? builtOptions : convertOptions(builtOptions);
  }, [convertOptions, dimension, renderer, translationDependencies]);

  return { label, options };
};

export default useObservabilityDimensionOptions;
