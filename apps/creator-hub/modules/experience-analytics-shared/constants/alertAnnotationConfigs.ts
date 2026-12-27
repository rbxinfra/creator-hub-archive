import {
  ConfiguredAlertAnnotationSeverityDimensions,
  isConfiguredAlertAnnotationSeverityDimension,
  type ConfiguredAlertAnnotationSeverityDimension,
} from '@rbx/creator-analytics/configured';
import { AlertAnnotationSeverity } from '@modules/charts-generic/charts/types/Annotations';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

export const AlertAnnotationSeverityDimension = ConfiguredAlertAnnotationSeverityDimensions;
export type TAlertAnnotationSeverityDimension = ConfiguredAlertAnnotationSeverityDimension;
export const isAlertAnnotationSeverityDimension = isConfiguredAlertAnnotationSeverityDimension;

export type TSeverityBreakdownValue = {
  dimension: TAlertAnnotationSeverityDimension;
  value: AlertAnnotationSeverity;
};
export const isSeverityBreakdownValue = (
  breakdownValue: RAQIV2BreakdownValue,
): breakdownValue is TSeverityBreakdownValue => {
  const { dimension, value } = breakdownValue;
  return (
    !!dimension &&
    !!value &&
    isAlertAnnotationSeverityDimension(dimension) &&
    isValidEnumValue(AlertAnnotationSeverity, value)
  );
};
