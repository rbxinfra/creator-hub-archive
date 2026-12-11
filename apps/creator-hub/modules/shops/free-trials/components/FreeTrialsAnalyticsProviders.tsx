import type { ReactNode } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-analytics/configured';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import { AnalyticsContextLayerInnerProvider } from '@modules/experience-analytics-shared/context/AnalyticsContextLayerProvider';
import type {
  AnalyticsPageConfigDateOptions,
  CreatorAnalyticsPageSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';

// Custom ranges can start at most a year before today.
const DATE_RANGE_LOOKBACK_DAYS = 365;

export const FREE_TRIALS_TIME_RANGE_OPTIONS = {
  type: 'dateRange',
  supportedRanges: [
    RAQIV2DateRangeType.Last7Days,
    RAQIV2DateRangeType.Last28Days,
    RAQIV2DateRangeType.Last56Days,
    RAQIV2DateRangeType.Last90Days,
    RAQIV2DateRangeType.Custom,
  ],
  defaultRange: RAQIV2DateRangeType.Last28Days,
  excludeEndDateInRange: false,
  maxEndDateOffset: 0,
  maxStartDateOffsetDays: DATE_RANGE_LOOKBACK_DAYS,
} as const satisfies AnalyticsPageConfigDateOptions;

const pageConfig: CreatorAnalyticsPageSurfaceConfig = {
  resourceTypes: [RAQIV2ChartResourceType.Universe],
  filterDimensions: [],
  breakdownDimensions: [],
  timeRangeOptions: FREE_TRIALS_TIME_RANGE_OPTIONS,
  surfaceAnnotationOptions: {
    supportedAnnotationTypes: [],
    defaultAnnotationTypes: [],
    showAnnotationsControl: false,
  },
  body: [],
};

/** The date range shared by the free trials summary cards and tables. */
export default function FreeTrialsAnalyticsProviders({ children }: { children: ReactNode }) {
  return (
    <AnalyticsContextLayerInnerProvider config={pageConfig}>
      {children}
    </AnalyticsContextLayerInnerProvider>
  );
}
