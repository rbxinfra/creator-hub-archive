import maturedOverviewJson from '../mockData/maturedOverview.json';
import type { MaturedOverviewMock } from '../types/maturedOverview';

/* oxlint-disable typescript/no-unsafe-type-assertion -- static mock JSON authored to match MaturedOverviewMock */
const maturedOverviewData: MaturedOverviewMock = maturedOverviewJson as MaturedOverviewMock;
/* oxlint-enable typescript/no-unsafe-type-assertion */

export default maturedOverviewData;
