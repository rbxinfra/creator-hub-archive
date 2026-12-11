import {
  isRAQIQueryError,
  RAQIQueryErrorCode,
  RAQIQueryValidationField,
} from '@rbx/analytics-query-gateway-helpers';
import { ChartAbnormalStatus } from '@rbx/analytics-ui';
import {
  type AceDagExecutionErrorContext,
  isAceDagExecutionError,
} from '../query/AceDagExecutionError';
import { AnalyticsValidationError, AnalyticsValidationErrorType } from '../query/validateRequest';
import type { TranslationDescriptor, PendingTranslationFormatter } from '../types/metadata';

const ANALYTICS_NAMESPACE = 'CreatorDashboard.Analytics';

export type CoreChartLoadState = {
  readonly isDataLoading: boolean;
  readonly isUserForbidden?: boolean;
  readonly isResponseFailed: boolean;
  readonly error?: unknown;
};

export type CoreChartAbnormalState = {
  readonly status: ChartAbnormalStatus;
  readonly description?: string;
  readonly secondaryDescription?: string;
};

type CoreChartErrorState = {
  readonly status: typeof ChartAbnormalStatus.Error;
  readonly description: string;
  readonly secondaryDescription: string;
};

const defaultPendingTranslation: PendingTranslationFormatter = (
  english,
  _description,
  _descriptor,
  params,
) =>
  Object.entries(params ?? {}).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, value),
    english,
  );

const isKnownRAQIQueryErrorCode = (code: number): code is RAQIQueryErrorCode =>
  code in RAQIQueryErrorCode;

/** A newly generated validation field must get an explicit UI mapping. */
const assertExhaustive = (value: never): never => {
  throw new Error(`Unhandled RAQIQueryValidationField variant: ${String(value)}`);
};

export const getCoreRequestFailedAbnormalState = (
  tPendingTranslation: PendingTranslationFormatter = defaultPendingTranslation,
): CoreChartErrorState => ({
  status: ChartAbnormalStatus.Error,
  description: tPendingTranslation(
    'Request failed',
    'Chart error-state title when a data request fails',
    { key: 'Message.RequestFailedTitle', namespace: 'CreatorDashboard.Analytics' },
  ),
  secondaryDescription: tPendingTranslation(
    'Please try again later',
    'Chart error-state secondary guidance when a data request fails',
    { key: 'Message.RequestFailedSecondary', namespace: 'CreatorDashboard.Analytics' },
  ),
});

const noDataForSelectedFilter = (
  tPendingTranslation: PendingTranslationFormatter,
): CoreChartAbnormalState => ({
  status: ChartAbnormalStatus.NoData,
  description: tPendingTranslation(
    'No data for selected filter',
    'Chart empty-state title when the selected filter yields no data or is unsupported',
    { key: 'Message.NoDataForSelectedFilterTitle', namespace: 'CreatorDashboard.Analytics' },
  ),
  secondaryDescription: tPendingTranslation(
    'Try changing the filters or search',
    'Chart empty-state secondary guidance when the selected filter yields no data',
    { key: 'Message.NoDataForSelectedFilterSecondary', namespace: 'CreatorDashboard.Analytics' },
  ),
});

const noDataForSelectedBreakdown = (
  tPendingTranslation: PendingTranslationFormatter,
): CoreChartAbnormalState => ({
  status: ChartAbnormalStatus.NoData,
  description: tPendingTranslation(
    'No data for selected breakdown',
    'Chart empty-state title when the selected breakdown yields no data or is unsupported',
    { key: 'Message.NoDataForSelectedBreakdownTitle', namespace: 'CreatorDashboard.Analytics' },
  ),
  secondaryDescription: tPendingTranslation(
    'Try changing the breakdown',
    'Chart empty-state secondary guidance when the selected breakdown yields no data',
    { key: 'Message.NoDataForSelectedBreakdownSecondary', namespace: 'CreatorDashboard.Analytics' },
  ),
});

const noDataForSelectedTimeInterval = (
  tPendingTranslation: PendingTranslationFormatter,
): CoreChartAbnormalState => ({
  status: ChartAbnormalStatus.NoData,
  description: tPendingTranslation(
    'No data for selected time interval',
    'Chart empty-state title when the selected time interval yields no data or is unsupported',
    { key: 'Message.NoDataForSelectedTimeIntervalTitle', namespace: 'CreatorDashboard.Analytics' },
  ),
  secondaryDescription: tPendingTranslation(
    'Try changing the interval',
    'Chart empty-state secondary guidance when the selected time interval yields no data',
    {
      key: 'Message.NoDataForSelectedTimeIntervalSecondary',
      namespace: 'CreatorDashboard.Analytics',
    },
  ),
});

const incompleteDataOnSelectedInterval = (
  tPendingTranslation: PendingTranslationFormatter,
): CoreChartAbnormalState => ({
  status: ChartAbnormalStatus.NoData,
  description: tPendingTranslation(
    'Incomplete data on selected interval',
    'Chart empty-state title when part of the selected interval predates metric retention',
    {
      key: 'Message.IncompleteDataOnSelectedIntervalTitle',
      namespace: 'CreatorDashboard.Analytics',
    },
  ),
  secondaryDescription: tPendingTranslation(
    'Try selecting a shorter interval',
    'Chart empty-state secondary guidance when part of the selected interval predates metric retention',
    {
      key: 'Message.IncompleteDataOnSelectedIntervalSecondary',
      namespace: 'CreatorDashboard.Analytics',
    },
  ),
});

const noAccess = (tPendingTranslation: PendingTranslationFormatter): CoreChartAbnormalState => ({
  status: ChartAbnormalStatus.NoAccess,
  description: tPendingTranslation(
    'No access',
    'Chart empty-state title when the user lacks permission to view the chart',
    { key: 'Message.NoAccessTitle', namespace: 'CreatorDashboard.Analytics' },
  ),
  secondaryDescription: tPendingTranslation(
    'Contact the owner to grant you permission or switch accounts',
    'Chart empty-state secondary guidance when the user lacks permission to view the chart',
    { key: 'Message.NoAccessSecondary', namespace: 'CreatorDashboard.Analytics' },
  ),
});

export const getCoreComputedMetricExecutionFailedState = (
  tPendingTranslation: PendingTranslationFormatter = defaultPendingTranslation,
): CoreChartErrorState => ({
  status: ChartAbnormalStatus.Error,
  description: tPendingTranslation(
    'Unable to compute formula',
    'Chart error-state title when computed metric formula execution fails',
    { key: 'Message.ComputedMetricExecutionFailedTitle', namespace: 'CreatorDashboard.Analytics' },
  ),
  secondaryDescription: tPendingTranslation(
    'Check the formula and metric sources, then try again.',
    'Chart error-state secondary guidance when computed metric formula execution fails',
    {
      key: 'Message.ComputedMetricExecutionFailedSecondary',
      namespace: 'CreatorDashboard.Analytics',
    },
  ),
});

export const getCoreComputedMetricComplexityExceededState = (
  context: AceDagExecutionErrorContext | undefined,
  tPendingTranslation: PendingTranslationFormatter = defaultPendingTranslation,
): CoreChartErrorState => {
  const complexity = context?.complexity;
  const args =
    complexity?.actual !== undefined && complexity.max !== undefined
      ? { actual: complexity.actual, max: complexity.max }
      : { actual: '—', max: '—' };

  switch (complexity?.kind) {
    case 'depth':
      return {
        status: ChartAbnormalStatus.Error,
        description: tPendingTranslation(
          'Formula too nested',
          'Chart error-state title when a computed metric formula exceeds ACE depth limits',
          {
            key: 'Message.ComputedMetricFormulaTooDeepTitle',
            namespace: 'CreatorDashboard.Analytics',
          },
        ),
        secondaryDescription: tPendingTranslation(
          'This formula has {actual} nested steps (max {max}). Simplify it and try again.',
          'Chart error-state secondary when a formula exceeds ACE depth limits. {actual} is measured depth; {max} is the allowed depth.',
          {
            key: 'Message.ComputedMetricFormulaTooDeepSecondary',
            namespace: 'CreatorDashboard.Analytics',
          },
          args,
        ),
      };
    case 'nodes':
      return {
        status: ChartAbnormalStatus.Error,
        description: tPendingTranslation(
          'Formula has too many steps',
          'Chart error-state title when a computed metric formula exceeds ACE node-count limits',
          {
            key: 'Message.ComputedMetricFormulaTooManyStepsTitle',
            namespace: 'CreatorDashboard.Analytics',
          },
        ),
        secondaryDescription: tPendingTranslation(
          'This formula has {actual} steps (max {max}). Remove unused steps or split it into multiple formulas.',
          'Chart error-state secondary when a formula exceeds ACE node-count limits. {actual} is measured node count; {max} is the allowed count.',
          {
            key: 'Message.ComputedMetricFormulaTooManyStepsSecondary',
            namespace: 'CreatorDashboard.Analytics',
          },
          args,
        ),
      };
    case 'query_nodes':
      return {
        status: ChartAbnormalStatus.Error,
        description: tPendingTranslation(
          'Formula uses too many sources',
          'Chart error-state title when a computed metric formula exceeds ACE source-metric limits',
          {
            key: 'Message.ComputedMetricFormulaTooManySourcesTitle',
            namespace: 'CreatorDashboard.Analytics',
          },
        ),
        secondaryDescription: tPendingTranslation(
          'This formula uses {actual} source metrics (max {max}). Remove source metrics or split it into multiple formulas.',
          'Chart error-state secondary when a formula exceeds ACE source-metric limits. {actual} is measured query-node count; {max} is the allowed count.',
          {
            key: 'Message.ComputedMetricFormulaTooManySourcesSecondary',
            namespace: 'CreatorDashboard.Analytics',
          },
          args,
        ),
      };
    case 'cost':
      return {
        status: ChartAbnormalStatus.Error,
        description: tPendingTranslation(
          'Formula too complex',
          'Chart error-state title when a computed metric formula exceeds ACE estimated-cost limits',
          {
            key: 'Message.ComputedMetricFormulaTooCostlyTitle',
            namespace: 'CreatorDashboard.Analytics',
          },
        ),
        secondaryDescription: tPendingTranslation(
          "This formula's estimated cost is {actual} (max {max}). Simplify it and try again.",
          'Chart error-state secondary when a formula exceeds ACE estimated-cost limits. {actual} is measured cost; {max} is the allowed cost.',
          {
            key: 'Message.ComputedMetricFormulaTooCostlySecondary',
            namespace: 'CreatorDashboard.Analytics',
          },
          args,
        ),
      };
    case 'unknown':
    case undefined:
    default:
      return {
        status: ChartAbnormalStatus.Error,
        description: tPendingTranslation(
          'Formula too complex',
          'Chart error-state title when a computed metric formula exceeds ACE complexity limits',
          {
            key: 'Message.ComputedMetricFormulaTooComplexTitle',
            namespace: 'CreatorDashboard.Analytics',
          },
        ),
        secondaryDescription: tPendingTranslation(
          'Simplify the formula and try again.',
          'Chart error-state secondary when a formula exceeds ACE complexity limits without a known limit kind',
          {
            key: 'Message.ComputedMetricFormulaTooComplexSecondary',
            namespace: 'CreatorDashboard.Analytics',
          },
        ),
      };
  }
};

export const deriveCoreChartAbnormalState = ({
  state,
  hasNoData,
  translate,
  tPendingTranslation = defaultPendingTranslation,
}: {
  readonly state: CoreChartLoadState;
  readonly hasNoData?: boolean;
  readonly translate: (descriptor: TranslationDescriptor) => string;
  readonly tPendingTranslation?: PendingTranslationFormatter;
}): CoreChartAbnormalState | undefined => {
  const { isDataLoading, isUserForbidden, isResponseFailed, error } = state;
  if (isDataLoading) {
    return {
      status: ChartAbnormalStatus.Loading,
    };
  }
  if (isUserForbidden) {
    return noAccess(tPendingTranslation);
  }
  if (isResponseFailed) {
    if (error instanceof AnalyticsValidationError) {
      switch (error.type) {
        case AnalyticsValidationErrorType.UnsupportedGranularity:
          return noDataForSelectedTimeInterval(tPendingTranslation);
        case AnalyticsValidationErrorType.UnsupportedBreakdown:
          return noDataForSelectedBreakdown(tPendingTranslation);
        case AnalyticsValidationErrorType.UnsupportedFilter:
        case AnalyticsValidationErrorType.UnsupportedFilterValue:
          return noDataForSelectedFilter(tPendingTranslation);
        case AnalyticsValidationErrorType.InvalidOtherSeriesSelection:
        default:
          return getCoreRequestFailedAbnormalState(tPendingTranslation);
      }
    }
    if (isAceDagExecutionError(error)) {
      if (error.source === 'computed-metric') {
        if (error.code === 'ERROR_CODE_COMPLEXITY_EXCEEDED') {
          return getCoreComputedMetricComplexityExceededState(error.context, tPendingTranslation);
        }
        return getCoreComputedMetricExecutionFailedState(tPendingTranslation);
      }
      return getCoreRequestFailedAbnormalState(tPendingTranslation);
    }
    if (isRAQIQueryError(error)) {
      const errorCode =
        error.isKnownCode && isKnownRAQIQueryErrorCode(error.code) ? error.code : undefined;
      switch (errorCode) {
        case RAQIQueryErrorCode.QueryValidationFailed: {
          const field = error.validationDetails?.field;
          // Retention errors have no dedicated field; older gateways report them as filter errors.
          if (error.message.includes('exceeds the data retention period')) {
            return incompleteDataOnSelectedInterval(tPendingTranslation);
          }
          // Mirror client-side request validation for equivalent server-side validation_details.
          switch (field) {
            case RAQIQueryValidationField.Filter:
              return noDataForSelectedFilter(tPendingTranslation);
            case RAQIQueryValidationField.Granularity:
              return noDataForSelectedTimeInterval(tPendingTranslation);
            case RAQIQueryValidationField.TimeRange:
              return {
                status: ChartAbnormalStatus.NoData,
                description: tPendingTranslation(
                  "The selected time range isn't supported for this chart. Adjust the range and try again.",
                  'Empty state message when the requested time range was rejected by the backend',
                  {
                    key: 'Message.UnsupportedTimeRangeForChart',
                    namespace: 'CreatorDashboard.Analytics',
                  },
                ),
              };
            case RAQIQueryValidationField.Breakdown:
              return noDataForSelectedBreakdown(tPendingTranslation);
            case RAQIQueryValidationField.Metric:
            case undefined:
              return noDataForSelectedFilter(tPendingTranslation);
            default:
              return assertExhaustive(field);
          }
        }
        case RAQIQueryErrorCode.QueryTransientFailure:
          return {
            status: ChartAbnormalStatus.Error,
            description: tPendingTranslation(
              "Couldn't load this chart. Please try again in a moment.",
              'Empty state message for charts that failed due to a transient backend issue',
              { key: 'Message.QueryTransientFailure', namespace: 'CreatorDashboard.Analytics' },
            ),
          };
        case undefined:
        case RAQIQueryErrorCode.QueryFailed:
        default:
          return getCoreRequestFailedAbnormalState(tPendingTranslation);
      }
    }
    return getCoreRequestFailedAbnormalState(tPendingTranslation);
  }

  if (hasNoData) {
    return {
      status: ChartAbnormalStatus.NoData,
      description: translate({ key: 'Message.NoDataReturn', namespace: ANALYTICS_NAMESPACE }),
    };
  }

  return undefined;
};
