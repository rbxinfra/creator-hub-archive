import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Chart, Options, Point, SeriesSankeyOptions } from 'highcharts';
import { IconButton } from '@rbx/foundation-ui';
import { SankeyLabelFontSize, SankeyNodePadding } from './charts/sankey/sankeyLabelGeometry';
import SankeyOverview, {
  DefaultOverviewMaxHeight,
  DefaultOverviewMaxWidth,
} from './charts/sankey/SankeyOverview';
import { useSankeyViewport } from './charts/sankey/useSankeyViewport';
import { ExtendedCategoricalChartColors, getChartThemedColors } from './color';
import GenericSeriesChart from './GenericSeriesChart';
import { useSankeyChartOptions } from './highchart-options/chartOptions';
import { useSankeyTooltipOptions } from './highchart-options/tooltipOptions';
import useChartTheme from './theme/useChartTheme';
import { ChartStyleMode, ChartType } from './types/BaseChart';
import type {
  SankeyChartProps,
  SankeyLink,
  SankeyNode,
  SankeyZoomAction,
} from './types/SankeyChart';
import { SETTLED_ELEMENT_WIDTH_DELAY_MS } from './useSettledElementWidth';
import {
  applySankeyNodePresentation,
  setSankeyInactiveState,
} from './utils/applySankeyNodePresentation';
import { computeSankeyContentSize } from './utils/computeSankeyContentSize';
import {
  extractSankeyOverviewModel,
  type SankeyOverviewModel,
} from './utils/extractSankeyOverviewModel';
import {
  buildSankeyNodes,
  densifySankeyNodeColumns,
  resolveSankeyNodeLabel,
} from './utils/sankeyUtils';

/** Matches the other chart types in `ChartStyleMode.Normal` so cards line up. */
const DefaultHeight = 360;
const DefaultMaxHeight = 640;
const DefaultNodeWidth = 8;
const DefaultNodeRadius = 4;
const DefaultMaxZoom = 8;
const DefaultMinNodeThickness = 0;
const DefaultMinColumnWidth = 0;
/** Ignore sub-pixel width jitter so Highcharts is not remounted across an integer boundary. */
const MeasuredWidthHysteresisPx = 1;
/** Soft ribbons so gradients don't overpower the stage bars (design idle). */
const DefaultLinkOpacity = 0.2;
/** Hovered ribbon opacity (design on-hover). */
const HoverLinkOpacity = 1;
/**
 * Dimmed ribbon opacity when another node/link is hovered. Slightly above
 * Highcharts' 0.1 default so inactive paths stay readable as muted color.
 */
const InactiveLinkOpacity = 0.12;
const InactiveNodeOpacity = 0.25;
const UnfocusedInactiveState = { linkOpacity: InactiveLinkOpacity, opacity: InactiveNodeOpacity };
// When focus is pinned, presentation owns dimming, so a hover only softens the rest.
const FocusedInactiveState = { linkOpacity: DefaultLinkOpacity, opacity: 1 };
/** Pinned-focus opacities (click-to-focus). */
const FocusActiveLinkOpacity = 0.75;
const FocusDimmedLinkOpacity = 0.1;
const FocusDimmedNodeOpacity = 0.25;
/**
 * Background-colored stroke around stage bars. Half sits outside the fill
 * (via paint-order) so ribbons appear to stop short of the bar.
 */
const DefaultNodeBorderWidth = 4;
const DefaultOverviewHideDelayMs = 1200;

/**
 * Chrome classes rely on Creator Hub scanning `packages/analytics-ui` in
 * `tailwind.config.ts`. Keep that content path if these classes move or grow.
 *
 * Foundation Tailwind has no utilities for overflow, box-sizing, opacity or
 * transform-origin, and no tokens for absolute offsets, so those stay arbitrary.
 */
const RootClassName = 'relative width-full [overflow:hidden] [min-width:0]';
const ScrollContainerClassName =
  'relative width-full [overflow:auto] [overscroll-behavior:contain]';
/**
 * Applied only while zoom is on, where pointer handlers drive panning and the
 * browser must not claim the gesture. Without zoom the canvas scrolls natively.
 */
const PanTouchActionClassName = '[touch-action:none]';
const ZoomControlsClassName = 'absolute flex flex-col gap-xsmall top-[8px] right-[8px] [z-index:2]';
const OverviewContainerClassName =
  'absolute transition-opacity ease-standard-out bottom-[8px] left-[8px] [z-index:2]';
const OverviewVisibleClassName = 'pointer-events-auto [opacity:1]';
const OverviewHiddenClassName = 'pointer-events-none [opacity:0]';
/** Equal top/bottom padding centers short diagrams, so padding must not shrink the box. */
const CenteringWrapperClassName = '[box-sizing:content-box]';
const ClipClassName = '[overflow:hidden]';
const ChartStageClassName = '[overflow:hidden] [transform-origin:0_0]';

const ViewportTestId = 'sankey-viewport';

const ZoomAction = {
  ZoomIn: 'zoomIn',
  ZoomOut: 'zoomOut',
  ResetView: 'resetView',
} as const satisfies Record<string, SankeyZoomAction>;

/** Sankey points carry node identity that Highcharts' `Point` type omits. */
type SankeyPointContext = Point & {
  isNode?: boolean;
  id?: string;
};

const SankeyChart = ({
  data,
  tooltipFormatter,
  formatDataLabel,
  chartStyleMode = ChartStyleMode.Normal,
  height = DefaultHeight,
  onChartLoad,
  containerHeight: containerHeightProp,
  zoomLabelsFormatter,
}: SankeyChartProps) => {
  const { nodes: givenNodes, links } = data;
  const nodes = useMemo(() => densifySankeyNodeColumns(givenNodes), [givenNodes]);
  // The frame renders even while empty so the card keeps its height and the
  // ResizeObserver stays attached, leaving a measured width ready for data.
  // Highcharts itself only mounts once there is something to draw.
  const hasSeries = nodes.length > 0 && links.length > 0;
  const theme = useChartTheme();
  const { dataLabelText } = getChartThemedColors(theme);
  const nodeBorderColor = theme.color.surface0;

  const outerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const overviewHoverHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  // Highcharts mounts only after the first measurement, so it is never built at a fallback width
  // and rebuilt moments later.
  const [hasMeasuredWidth, setHasMeasuredWidth] = useState(false);
  const [isWidthSettling, setIsWidthSettling] = useState(false);
  const [focusedNodeId, setFocusedNodeId] = useState<string | undefined>(undefined);
  // Focus is applied to the chart directly: routing it through the options rebuilds the series.
  const focusedNodeIdRef = useRef(focusedNodeId);
  const [overviewModel, setOverviewModel] = useState<SankeyOverviewModel | undefined>(undefined);
  const [isOverviewHovered, setIsOverviewHovered] = useState(false);

  const { contentWidth, contentHeight } = useMemo(
    () =>
      computeSankeyContentSize({
        nodes,
        links,
        measuredWidth,
        height,
        nodeWidth: DefaultNodeWidth,
        nodePadding: SankeyNodePadding,
        minNodeThickness: DefaultMinNodeThickness,
        minColumnWidth: DefaultMinColumnWidth,
      }),
    [nodes, links, measuredWidth, height],
  );

  // Highcharts' `chart.update()` with `oneToOne` leaves stale sankey nodes
  // behind and skips relayout on size changes, so remounting on a key change
  // is the only reliable way to pick up new data or a new stage size.
  const chartKey = useMemo(
    () =>
      `${nodes.map((n: SankeyNode) => n.id).join(',')}|${links.map((l: SankeyLink) => `${l.from}:${l.to}`).join(',')}|${contentWidth}x${contentHeight}`,
    [nodes, links, contentWidth, contentHeight],
  );

  // Zoom is opt-in: without labels for the controls there is no affordance to
  // undo a gesture zoom, so gestures and the minimap stay off as well.
  const isZoomEnabled = zoomLabelsFormatter !== undefined;

  // Small funnels keep a zoom floor of 1; larger canvases can zoom out to fit.
  const fitZoom =
    measuredWidth > 0
      ? Math.min(1, measuredWidth / contentWidth, DefaultMaxHeight / contentHeight)
      : 1;

  const {
    scrollRef,
    zoom,
    viewport,
    isPanning,
    zoomIn,
    zoomOut,
    reset,
    scrollTo,
    signalPanActivity,
    wasDraggedRef,
  } = useSankeyViewport({
    contentWidth,
    contentHeight,
    enabled: true,
    zoomEnabled: isZoomEnabled,
    minZoom: fitZoom,
    maxZoom: DefaultMaxZoom,
    panHideDelayMs: DefaultOverviewHideDelayMs,
  });

  const applyPresentation = useCallback(
    (chart: Chart) => {
      const pinnedNodeId = focusedNodeIdRef.current;
      setSankeyInactiveState(chart, pinnedNodeId ? FocusedInactiveState : UnfocusedInactiveState);
      applySankeyNodePresentation(chart, {
        nodeRadius: DefaultNodeRadius,
        borderWidth: DefaultNodeBorderWidth,
        borderColor: nodeBorderColor,
        focusedNodeId: pinnedNodeId,
        idleLinkOpacity: DefaultLinkOpacity,
        activeLinkOpacity: FocusActiveLinkOpacity,
        dimmedLinkOpacity: FocusDimmedLinkOpacity,
        dimmedNodeOpacity: FocusDimmedNodeOpacity,
      });
    },
    [nodeBorderColor],
  );

  const refreshOverviewModel = useCallback(
    (chart: Chart) => {
      if (!isZoomEnabled) {
        return;
      }
      const nextModel = extractSankeyOverviewModel(chart);
      setOverviewModel((previous) =>
        previous?.width === nextModel?.width &&
        previous?.height === nextModel?.height &&
        previous?.nodes.length === nextModel?.nodes.length &&
        previous?.links.length === nextModel?.links.length
          ? previous
          : nextModel,
      );
    },
    [isZoomEnabled],
  );

  const nodesById = useMemo(() => {
    const map = new Map<string, SankeyNode>();
    for (const node of nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [nodes]);

  const nodeFormatter = useCallback(
    function sankeyNodeLabelFormatter(this: SankeyPointContext): string | undefined {
      return resolveSankeyNodeLabel({
        nodeId: this.id ?? this.name,
        nodeName: this.name,
        nodesById,
        formatDataLabel,
      });
    },
    [formatDataLabel, nodesById],
  );

  const toggleFocus = useCallback((nodeId: string) => {
    setFocusedNodeId((current) => (current === nodeId ? undefined : nodeId));
  }, []);

  const clearFocus = useCallback(() => setFocusedNodeId(undefined), []);

  const series: SeriesSankeyOptions[] = useMemo(() => {
    if (links.length === 0 || nodes.length === 0) {
      return [];
    }

    return [
      {
        type: ChartType.Sankey,
        data: links,
        nodes: buildSankeyNodes({
          nodes,
          colors: ExtendedCategoricalChartColors,
          theme,
        }),
        nodePadding: SankeyNodePadding,
        nodeWidth: DefaultNodeWidth,
        linkOpacity: DefaultLinkOpacity,
        linkColorMode: 'gradient',
        // Highcharts uses minLinkWidth as a floor for both link and node thickness.
        minLinkWidth: DefaultMinNodeThickness,
        borderWidth: DefaultNodeBorderWidth,
        borderColor: nodeBorderColor,
        states: {
          hover: {
            linkOpacity: HoverLinkOpacity,
            opacity: 1,
          },
          // Presentation swaps this for `FocusedInactiveState` while focus is pinned.
          inactive: UnfocusedInactiveState,
        },
        events: {
          // A hover resets the opacities presentation set for pinned focus.
          mouseOut(this: { chart: Chart }) {
            applyPresentation(this.chart);
          },
        },
        point: {
          events: {
            click(this: SankeyPointContext) {
              if (!this.isNode) {
                return;
              }
              const nodeId = this.id ?? this.name;
              if (nodeId) {
                toggleFocus(nodeId);
              }
            },
          },
        },
        dataLabels: {
          enabled: true,
          crop: false,
          overflow: 'allow',
          allowOverlap: true,
          verticalAlign: 'top',
          color: dataLabelText,
          padding: SankeyNodePadding,
          style: {
            textOutline: 'none',
            fontSize: `${SankeyLabelFontSize}px`,
            fontWeight: '400',
          },
          nodeFormatter,
        },
      },
    ];
  }, [
    links,
    nodes,
    theme,
    nodeBorderColor,
    applyPresentation,
    toggleFocus,
    dataLabelText,
    nodeFormatter,
  ]);

  const chartOptions = useSankeyChartOptions({
    chartStyleMode,
    height: contentHeight,
    onChartLoad,
  });

  const chartOptionsWithPresentation = useMemo(
    () => ({
      ...chartOptions,
      width: contentWidth,
      events: {
        ...chartOptions.events,
        // Highcharts fires `render` right after `load`, and that pass applies presentation.
        load(this: Chart, event: Event) {
          chartRef.current = this;
          chartOptions.events?.load?.call(this, event);
        },
        render(this: Chart, event: Event) {
          chartRef.current = this;
          chartOptions.events?.render?.call(this, event);
          applyPresentation(this);
          refreshOverviewModel(this);
        },
      },
    }),
    [applyPresentation, refreshOverviewModel, chartOptions, contentWidth],
  );
  const tooltipOptions = useSankeyTooltipOptions(tooltipFormatter);

  const highchartsOptions: Options = useMemo(
    () => ({
      series,
      chart: chartOptionsWithPresentation,
      tooltip: tooltipOptions,
      title: { text: undefined },
      credits: { enabled: false },
    }),
    [series, chartOptionsWithPresentation, tooltipOptions],
  );

  // Observe the outer wrapper rather than the scroll viewport: inside a flex
  // card an overflow:auto viewport can report 0 width until Highcharts mounts.
  //
  // The measurement is floored because the stage is sized in explicit pixels
  // inside a scroll viewport that is exactly as wide as this wrapper. A width
  // rounded up past the wrapper's fractional width overflows by a subpixel,
  // which shows a horizontal scrollbar; that scrollbar then eats viewport
  // height and forces a vertical scrollbar too. `clientWidth` rounds to the
  // nearest integer, so the bounding rect is the only unrounded source for the
  // synchronous first read (this wrapper carries no padding or border).
  //
  // Growth still requires a raw delta of at least 1px so jitter across an
  // integer boundary does not remount Highcharts via `chartKey`.
  //
  // A new width remounts Highcharts, so after the first one it waits until the
  // wrapper stops resizing, like Highcharts' own reflow, rather than remounting
  // on every frame of a resize. Until then the stage keeps its size and the
  // viewport clips it, so a shrinking wrapper never shows a scrollbar.
  useLayoutEffect(() => {
    const element = outerRef.current;
    if (!element) {
      return undefined;
    }
    let lastFlooredWidth = 0;
    let lastRawWidth = 0;
    let settleTimeout: ReturnType<typeof setTimeout> | undefined;
    const applyWidth = (nextWidth: number) => {
      const flooredWidth = Math.floor(nextWidth);
      if (flooredWidth <= 0) {
        return;
      }
      const isFirst = lastFlooredWidth === 0;
      const shrunk = flooredWidth < lastFlooredWidth;
      const grewPastHysteresis =
        flooredWidth > lastFlooredWidth &&
        Math.abs(nextWidth - lastRawWidth) >= MeasuredWidthHysteresisPx;
      if (!isFirst && !shrunk && !grewPastHysteresis) {
        return;
      }
      lastRawWidth = nextWidth;
      lastFlooredWidth = flooredWidth;
      clearTimeout(settleTimeout);
      if (isFirst) {
        setMeasuredWidth(flooredWidth);
        return;
      }
      setIsWidthSettling(true);
      settleTimeout = setTimeout(() => {
        setMeasuredWidth(flooredWidth);
        setIsWidthSettling(false);
      }, SETTLED_ELEMENT_WIDTH_DELAY_MS);
    };
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      applyWidth(entry.contentRect.width);
    });
    observer.observe(element);
    applyWidth(element.getBoundingClientRect().width);
    setHasMeasuredWidth(true);
    return () => {
      clearTimeout(settleTimeout);
      observer.disconnect();
    };
  }, []);

  // Re-apply presentation when focus changes without waiting for a Highcharts redraw.
  useLayoutEffect(() => {
    focusedNodeIdRef.current = focusedNodeId;
    const chart = chartRef.current;
    if (chart) {
      applyPresentation(chart);
    }
  }, [applyPresentation, focusedNodeId]);

  // Clear focus when clicking empty canvas; ignore the click that ends a drag-pan.
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return undefined;
    }
    const handleClick = (event: MouseEvent): void => {
      if (wasDraggedRef.current) {
        wasDraggedRef.current = false;
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const nodeGroup = target?.closest('[data-sankey-node], [data-node-id]');
      if (nodeGroup) {
        return;
      }
      // Highcharts point click already toggles; background clears.
      if (!target?.closest('.highcharts-point')) {
        clearFocus();
      }
    };
    element.addEventListener('click', handleClick);
    return () => element.removeEventListener('click', handleClick);
  }, [scrollRef, clearFocus, wasDraggedRef]);

  const scaledWidth = contentWidth * zoom;
  const scaledHeight = contentHeight * zoom;
  // Fixed viewport when containerHeight is set; otherwise shrink-to-content with a cap.
  const viewportHeight = containerHeightProp ?? Math.min(scaledHeight, DefaultMaxHeight);
  const verticalCenterOffset =
    scaledHeight + 1 < viewportHeight ? (viewportHeight - scaledHeight) / 2 : 0;
  const clientWidth = viewport.clientWidth || measuredWidth;
  const overflows = scaledWidth > clientWidth + 1 || scaledHeight > viewportHeight + 1;
  const overviewMounted = isZoomEnabled && overflows && overviewModel !== undefined;
  const overviewVisible = overviewMounted && (isPanning || isOverviewHovered);

  const handleOverviewMouseEnter = useCallback(() => {
    if (overviewHoverHideTimerRef.current) {
      clearTimeout(overviewHoverHideTimerRef.current);
      overviewHoverHideTimerRef.current = null;
    }
    setIsOverviewHovered(true);
  }, []);

  const handleOverviewMouseLeave = useCallback(() => {
    if (overviewHoverHideTimerRef.current) {
      clearTimeout(overviewHoverHideTimerRef.current);
    }
    overviewHoverHideTimerRef.current = setTimeout(() => {
      setIsOverviewHovered(false);
      overviewHoverHideTimerRef.current = null;
    }, DefaultOverviewHideDelayMs);
  }, []);

  useLayoutEffect(
    () => () => {
      if (overviewHoverHideTimerRef.current) {
        clearTimeout(overviewHoverHideTimerRef.current);
      }
    },
    [],
  );

  return (
    <div
      ref={outerRef}
      className={RootClassName}
      onMouseEnter={overviewMounted ? handleOverviewMouseEnter : undefined}
      onMouseLeave={overviewMounted ? handleOverviewMouseLeave : undefined}>
      <div
        ref={scrollRef}
        data-testid={ViewportTestId}
        className={
          isZoomEnabled
            ? `${ScrollContainerClassName} ${PanTouchActionClassName}`
            : ScrollContainerClassName
        }
        style={{
          height: viewportHeight,
          maxHeight: containerHeightProp !== undefined ? undefined : DefaultMaxHeight,
          overflowX: isWidthSettling ? 'hidden' : undefined,
        }}>
        <div
          className={CenteringWrapperClassName}
          style={{
            // Equal top/bottom padding centers short diagrams in a fixed
            // viewport; when overflowing the offset is 0 and content scrolls.
            width: scaledWidth,
            height: scaledHeight,
            paddingTop: verticalCenterOffset,
            paddingBottom: verticalCenterOffset,
          }}>
          <div
            className={ClipClassName}
            style={{
              width: scaledWidth,
              height: scaledHeight,
            }}>
            <div
              className={ChartStageClassName}
              style={{
                width: contentWidth,
                height: contentHeight,
                transform: `scale(${zoom})`,
              }}>
              {hasSeries && hasMeasuredWidth ? (
                <GenericSeriesChart
                  key={chartKey}
                  options={highchartsOptions}
                  highchartsModule='sankey'
                  showLocalizedTime={false}
                  chartUpdatePolicy='non-animated'
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {zoomLabelsFormatter ? (
        <div className={ZoomControlsClassName}>
          <IconButton
            icon='icon-filled-magnifying-glass-plus'
            ariaLabel={zoomLabelsFormatter(ZoomAction.ZoomIn)}
            onClick={zoomIn}
            variant='OverMedia'
            size='Small'
          />
          <IconButton
            icon='icon-filled-magnifying-glass-minus'
            ariaLabel={zoomLabelsFormatter(ZoomAction.ZoomOut)}
            onClick={zoomOut}
            variant='OverMedia'
            size='Small'
          />
          <IconButton
            icon='icon-filled-arrow-spin-counter-clockwise'
            ariaLabel={zoomLabelsFormatter(ZoomAction.ResetView)}
            onClick={reset}
            variant='OverMedia'
            size='Small'
          />
        </div>
      ) : null}

      {overviewMounted ? (
        <div
          className={`${OverviewContainerClassName} ${
            overviewVisible ? OverviewVisibleClassName : OverviewHiddenClassName
          }`}>
          <SankeyOverview
            model={overviewModel}
            viewport={viewport}
            zoom={zoom}
            maxWidth={DefaultOverviewMaxWidth}
            maxHeight={DefaultOverviewMaxHeight}
            onNavigate={scrollTo}
            onPanActivity={signalPanActivity}
          />
        </div>
      ) : null}
    </div>
  );
};

SankeyChart.displayName = 'SankeyChart';
export default React.memo(SankeyChart);
