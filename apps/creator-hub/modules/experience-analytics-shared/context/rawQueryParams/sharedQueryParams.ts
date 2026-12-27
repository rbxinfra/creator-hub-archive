import { AnnotationType } from '@modules/clients/analytics/annotations/annotations';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

export type ParsedQueryParam = string | string[] | null | undefined;

/** Distinguish an explicit empty selection from an absent param (use page defaults). */
export const BREAKDOWN_NONE_SENTINEL = 'None';

export function parseTimestamp(value: ParsedQueryParam): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = parseInt(Array.isArray(value) ? value[0] : value, 10);
  return Number.isFinite(new Date(parsed).getTime()) ? parsed : undefined;
}

export function parseAnnotations(
  value: ParsedQueryParam,
): Array<AnnotationType | 'None'> | undefined {
  if (!value) {
    return undefined;
  }
  const values = Array.isArray(value) ? value : [value];
  const parsed = values.filter(
    (v): v is AnnotationType | 'None' => v === 'None' || isValidEnumValue(AnnotationType, v),
  );
  return parsed.length > 0 ? parsed : undefined;
}
