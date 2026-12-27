import {
  computeConfiguredSpecOverride,
  type RAQIV2MetricGranularity,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import type { TQueryFilter as RAQIV2QueryFilter } from '@modules/clients/analytics/analyticsRAQIShared';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';

export type SpecOverride = {
  filter?:
    | {
        override: readonly RAQIV2QueryFilter[];
      }
    | {
        intersect: readonly RAQIV2QueryFilter[];
      };
  breakdown?:
    | {
        override: readonly TRAQIV2Dimension[];
      }
    | {
        intersect: readonly TRAQIV2Dimension[];
      };
  granularity?: {
    override: RAQIV2MetricGranularity;
  };
  /** CAUTION(gperkins@20250303): timeRange spec overrides are confusing for users, and should be rare */
  timeSpec?: {
    override: {
      startTime?: Date;
      endTime?: Date;
      snapGranularity?: RAQIV2MetricGranularity;
    };
  };
  limit?: {
    override: number;
  };
  benchmarkPercentiles?: {
    override: [number, number];
  };
};

const computeRAQIV2SpecOverride = <
  TSpec extends Partial<
    Pick<
      RAQIV2ChartSpec,
      'breakdown' | 'filter' | 'granularity' | 'timeSpec' | 'limit' | 'benchmarkPercentiles'
    >
  >,
>(
  spec: TSpec,
  specOverride: Partial<SpecOverride>,
): TSpec => computeConfiguredSpecOverride<TSpec, RAQIV2QueryFilter>(spec, specOverride);

export default computeRAQIV2SpecOverride;
