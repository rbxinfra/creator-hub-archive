import { createContext, useContext } from 'react';
import { WatermarkSurface, type QueryAttribution } from '@rbx/ownership-watermark';

/** The surfaces a query chart can be drawn on. The assistant sets its own. */
export type QueryWatermarkSurface = QueryAttribution['surface'];

/**
 * Which analytics surface the charts below are drawn on, so a watermark can say
 * where a screenshot came from. Fixed analytics pages are the default; the
 * Explore page and custom dashboards mount a provider.
 */
const WatermarkSurfaceContext = createContext<QueryWatermarkSurface>(WatermarkSurface.FixedPage);

export const WatermarkSurfaceProvider = WatermarkSurfaceContext.Provider;

export const useWatermarkSurface = (): QueryWatermarkSurface => useContext(WatermarkSurfaceContext);
