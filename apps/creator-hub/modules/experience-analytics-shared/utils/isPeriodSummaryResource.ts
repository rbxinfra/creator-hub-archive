import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';

/**
 * Only real universes can request the backend period summary. Placeholder
 * universe IDs (0 and the uninitialized -1) and other resources keep the
 * client-side summary.
 */
const isPeriodSummaryResource = (resource: RAQIV2ChartSpec['resource']): boolean =>
  resource.type === ChartResourceType.Universe && resource.id > 0;

export default isPeriodSummaryResource;
