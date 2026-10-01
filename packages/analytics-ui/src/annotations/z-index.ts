export const chartContainerZIndex = 1;
export const annotationZIndex = chartContainerZIndex + 1;

/**
 * Charts can render inside modals (z-index 1300), and Highcharts' default tooltip z-index is 3,
 * so the `outside` tooltip needs to be raised above the modal layer.
 */
export const chartTooltipZIndex = 1301;

/**
 * Raises an active annotation's expanded group, guide lines, and x-axis label above the chart
 * tooltip.
 */
export const activeAnnotationZIndex = 1500;

/**
 * Set z-index to 20 (maximum allowed value) to ensure plot band visibility above data series
 * Reference: https://api.highcharts.com/highcharts/yAxis.plotBands.zIndex
 */
export const rangeAnnotationPlotBandZIndex = 20;

/**
 * The range annotation plot band is painted with `fill: transparent`, which SVG still
 * treats as painted for hit testing. Anything interactive that can end up underneath it
 * therefore has to be painted above it, or the band silently swallows the pointer.
 *
 * Highcharts is no help here: it adds the reset zoom button with no z-index at all, and
 * `zIndexSetter` puts un-indexed elements below every indexed one. Both constants below
 * are what keep those controls reachable where they overlap a curtain.
 */
export const timelineScrubberZIndex = rangeAnnotationPlotBandZIndex + 1;
export const resetZoomButtonZIndex = timelineScrubberZIndex + 1;
