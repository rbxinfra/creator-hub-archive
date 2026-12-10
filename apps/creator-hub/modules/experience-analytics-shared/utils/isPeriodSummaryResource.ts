import { isPeriodSummaryResource as coreIsPeriodSummaryResource } from '@rbx/creator-analytics/core';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';

const isPeriodSummaryResource = (resource: RAQIV2ChartSpec['resource']): boolean =>
  coreIsPeriodSummaryResource(resource);

export default isPeriodSummaryResource;
