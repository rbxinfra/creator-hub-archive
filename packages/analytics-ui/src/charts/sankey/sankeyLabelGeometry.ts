/**
 * Node label geometry, shared between the Sankey series options that place the
 * labels and the chart spacing that has to leave room for them.
 */

/** Gap between stage bars, and the inset of a label below its bar's top edge. */
export const SankeyNodePadding = 16;

export const SankeyLabelFontSize = 12;

const SankeyLabelLineHeight = Math.round(SankeyLabelFontSize * 1.25);

/**
 * Room below the plot area for the last row of node labels. Highcharts scales
 * the densest column to fill the plot, so extra chart height would be absorbed.
 */
export const SankeyLabelSpacingBottom = SankeyNodePadding + SankeyLabelLineHeight;
