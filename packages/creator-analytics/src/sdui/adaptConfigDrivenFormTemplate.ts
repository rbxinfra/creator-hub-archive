import { CoreAnalyticsChartType } from '../core/charts/AnalyticsChart';
import type { CoreQueryFilter } from '../core/client/gatewayClient';
import {
  isValidMetricQueryLimit,
  type CoreMetricQueryOverrides,
} from '../core/state/effectiveMetricQuery';
import type { GranularityDurationConstraintRule } from '../core/types/metadata';
import {
  AnalyticsAnnotationType,
  AnalyticsDateRangeType,
  AnalyticsGranularity,
} from '../core/types/protocol';
import { collectMetricIdsFromSduiNode } from './collectMetricIds';
import { isSafeDescriptionLinkUrl } from './isSafeDescriptionLinkUrl';
import type {
  AnalyticsSduiChartGridItemNode,
  AnalyticsSduiChartNode,
  AnalyticsSduiChartTabSpec,
  AnalyticsSduiControlBarNode,
  AnalyticsSduiControlNode,
  AnalyticsSduiDocument,
  AnalyticsSduiNode,
  AnalyticsSduiScopeConfig,
  AnalyticsSduiSurfaceTabSpec,
  AnalyticsSduiTabbedChartNode,
  AnalyticsSduiTableNode,
  AnalyticsSduiText,
} from './types';
import {
  invalid,
  isRecord,
  isOperations,
  readDimensions,
  readMetrics,
  requireNumericSduiMetric,
} from './wireValidation';

type JsonRecord = Readonly<Record<string, unknown>>;

const isString = (value: unknown): value is string => typeof value === 'string';

// JavaScript Date can represent at most 100 million days on either side of the epoch.
const MAX_DATE_DAYS = 100_000_000;
const readDayCount = (value: unknown): number => {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_DATE_DAYS
  ) {
    return invalid('invalid date range day count');
  }
  return value;
};

const unwrapLiteral = (value: unknown): unknown => {
  if (isRecord(value) && value.kind === 'literal' && Object.hasOwn(value, 'value')) {
    return value.value;
  }
  return value;
};

const toStringArray = (value: unknown): string[] => {
  const unwrapped = unwrapLiteral(value);
  if (!Array.isArray(unwrapped)) {
    if (unwrapped === undefined) {
      return [];
    }
    return invalid('expected a list of strings');
  }
  if (!unwrapped.every((item): item is string => typeof item === 'string' && item.length > 0)) {
    return invalid('expected nonempty string entries');
  }
  return unwrapped;
};

const DATE_RANGE_VALUES = new Set<string>(Object.values(AnalyticsDateRangeType));
const GRANULARITY_VALUES = new Set<string>(Object.values(AnalyticsGranularity));
const ANNOTATION_VALUES = new Set<string>(Object.values(AnalyticsAnnotationType));

const isDateRangeType = (value: string): value is AnalyticsDateRangeType =>
  DATE_RANGE_VALUES.has(value);
const isGranularity = (value: string): value is AnalyticsGranularity =>
  GRANULARITY_VALUES.has(value);
const isAnnotationType = (value: string): value is AnalyticsAnnotationType =>
  ANNOTATION_VALUES.has(value);

const toSduiText = (value: unknown): AnalyticsSduiText | undefined => {
  const unwrapped = unwrapLiteral(value);
  if (isString(unwrapped)) {
    return unwrapped;
  }
  if (isRecord(unwrapped) && isString(unwrapped.key)) {
    const rawArgs = isRecord(unwrapped.args)
      ? unwrapped.args
      : isRecord(unwrapped.params)
        ? unwrapped.params
        : undefined;
    const params: Record<string, string> = {};
    if (rawArgs) {
      for (const [k, v] of Object.entries(rawArgs)) {
        if (typeof v === 'string' || typeof v === 'number') {
          params[k] = String(v);
        }
      }
    }
    return {
      key: unwrapped.key,
      ...(isString(unwrapped.fallback) ? { fallback: unwrapped.fallback } : {}),
      ...(isString(unwrapped.namespace) ? { namespace: unwrapped.namespace } : {}),
      ...(Object.keys(params).length > 0 ? { params } : {}),
    };
  }
  return undefined;
};

const mapWireChartType = (raw: unknown): CoreAnalyticsChartType | undefined => {
  if (!isString(raw)) {
    if (raw !== undefined) {
      return invalid('invalid chartType');
    }
    return undefined;
  }
  switch (raw) {
    case 'spline':
    case CoreAnalyticsChartType.Spline:
      return CoreAnalyticsChartType.Spline;
    case 'area':
    case CoreAnalyticsChartType.Area:
      return CoreAnalyticsChartType.Area;
    case 'column':
    case CoreAnalyticsChartType.StackedColumn:
      return CoreAnalyticsChartType.StackedColumn;
    case 'bar':
    case CoreAnalyticsChartType.HorizontalBar:
      return CoreAnalyticsChartType.HorizontalBar;
    case 'map':
    case CoreAnalyticsChartType.MapAndBar:
      return CoreAnalyticsChartType.MapAndBar;
    case 'pie':
    case CoreAnalyticsChartType.Pie:
      return CoreAnalyticsChartType.Pie;
    case 'duration_spline':
    case CoreAnalyticsChartType.DurationSpline:
      return CoreAnalyticsChartType.DurationSpline;
    case 'duration_area':
    case CoreAnalyticsChartType.DurationArea:
      return CoreAnalyticsChartType.DurationArea;
    case 'multiple_metric_spline':
    case CoreAnalyticsChartType.MultiMetricSpline:
      return CoreAnalyticsChartType.MultiMetricSpline;
    default:
      return invalid(`unsupported chartType ${raw}`);
  }
};

const parseFilters = (raw: unknown): CoreQueryFilter[] => {
  if (!Array.isArray(raw)) {
    return invalid('expected filter clauses');
  }
  return raw.map((entry: unknown) => {
    if (!isRecord(entry) || !isString(entry.dimension) || !Array.isArray(entry.values)) {
      return invalid('invalid filter clause');
    }
    return { dimension: entry.dimension, values: toStringArray(entry.values) };
  });
};

function listOverride<T>(raw: unknown, parse: (value: unknown) => readonly T[]) {
  if (raw === undefined) {
    return undefined;
  }
  if (!isRecord(raw) || 'override' in raw === 'intersect' in raw) {
    return invalid('expected either override or intersect');
  }
  return 'override' in raw
    ? { override: parse(raw.override) }
    : { intersect: parse(raw.intersect) };
}
const parseOverrides = (raw: unknown): CoreMetricQueryOverrides | undefined => {
  if (raw === undefined) {
    return undefined;
  }
  if (!isRecord(raw)) {
    return invalid('expected ChartOverrides');
  }
  const gran = isRecord(raw.granularity) ? raw.granularity.override : undefined;
  const range =
    isRecord(raw.dateRange) && isRecord(raw.dateRange.override)
      ? raw.dateRange.override.rangeType
      : undefined;

  return {
    ...(raw.limit !== undefined
      ? {
          limit:
            isRecord(raw.limit) && isValidMetricQueryLimit(raw.limit.override)
              ? { override: raw.limit.override }
              : invalid('invalid limit override'),
        }
      : {}),
    breakdown: listOverride(raw.breakdown, toStringArray),
    filter: listOverride(raw.filter, parseFilters),
    granularity:
      raw.granularity === undefined
        ? undefined
        : isString(gran) && isGranularity(gran)
          ? { override: gran }
          : invalid('invalid granularity override'),
    dateRange:
      raw.dateRange === undefined
        ? undefined
        : isString(range) && isDateRangeType(range)
          ? { override: { rangeType: range } }
          : invalid('invalid dateRange override'),
  };
};
const textByGranularity = (raw: unknown) => {
  if (raw === undefined) {
    return undefined;
  }
  if (!isRecord(raw)) {
    return invalid('expected granularity-specific text');
  }
  return Object.fromEntries(
    Object.entries(raw).map(([key, value]) => {
      const text = toSduiText(value);
      if (!isGranularity(key) || !text) {
        return invalid('invalid granularity-specific text');
      }
      return [key, text];
    }),
  );
};

const parseChartNode = (node: JsonRecord): AnalyticsSduiChartNode | null => {
  let metricId = isString(node.metric) ? node.metric : undefined;
  let secondaryMetricId: string | undefined;
  let useSecondaryYAxis: boolean | undefined;
  let primaryOverrides = node.overrides;
  let secondaryOverrides: CoreMetricQueryOverrides | undefined;
  if (Array.isArray(node.metrics)) {
    if (
      metricId ||
      node.metrics.length > 2 ||
      !node.metrics.every((entry: unknown) => isRecord(entry) && isString(entry.metric))
    ) {
      return invalid('unsupported multi-metric chart definition');
    }
    const first: unknown = node.metrics[0];
    const second: unknown = node.metrics[1];
    if (isRecord(first) && isString(first.metric)) {
      metricId = first.metric;
      if (first.overrides !== undefined && node.overrides !== undefined) {
        return invalid('ambiguous primary chart overrides');
      }
      primaryOverrides = first.overrides ?? node.overrides;
    }
    if (isRecord(second) && isString(second.metric)) {
      secondaryMetricId = second.metric;
      useSecondaryYAxis = second.useSecondaryYAxis === true;
      secondaryOverrides = parseOverrides(second.overrides);
    }
  }
  if (!metricId) {
    return invalid('chart without a metric');
  }

  const type = mapWireChartType(node.chartType);
  const chartKey = isString(node.chartKey) ? node.chartKey : undefined;
  const shared = {
    type: 'Chart' as const,
    id: isString(node.id) ? node.id : chartKey,
    chartKey,
    metricId,
    titleOverride: toSduiText(node.titleKey ?? node.titleLabel),
    tooltipOverride: toSduiText(node.definitionTooltipKey ?? node.tooltipLabel),
    ...(typeof node.chartHeight === 'number' ? { height: node.chartHeight } : {}),
    overrides: parseOverrides(primaryOverrides),
    titleByGranularity: textByGranularity(node.titleKeyByGranularity),
    tooltipByGranularity: textByGranularity(node.definitionTooltipKeyByGranularity),
  };
  if (secondaryMetricId) {
    if (type && type !== CoreAnalyticsChartType.MultiMetricSpline) {
      return invalid('secondary metric requires a multi-metric spline');
    }
    return {
      ...shared,
      chartType: CoreAnalyticsChartType.MultiMetricSpline,
      secondaryMetricId,
      useSecondaryYAxis,
      secondaryOverrides,
    };
  }
  if (type === CoreAnalyticsChartType.MultiMetricSpline) {
    return invalid('multi-metric spline needs two metrics');
  }
  if (!type) {
    return shared;
  }
  return { ...shared, chartType: type };
};

const parseTabbedChartNode = (node: JsonRecord): AnalyticsSduiTabbedChartNode | null => {
  if (!Array.isArray(node.tabs) || node.tabs.length === 0) {
    return invalid('tabbed chart without tabs');
  }
  const tabs: AnalyticsSduiChartTabSpec[] = [];
  for (let i = 0; i < node.tabs.length; i += 1) {
    const rawTab: unknown = node.tabs[i];
    if (!isRecord(rawTab) || !isRecord(rawTab.chart)) {
      return invalid('invalid chart tab');
    }
    const chart = rawTab.chart;
    if (!isString(chart.metric)) {
      return invalid('chart tab without metric');
    }
    const chartKey = isString(chart.chartKey) ? chart.chartKey : undefined;
    const key = isString(rawTab.key) ? rawTab.key : (chartKey ?? `${chart.metric}-${i}`);

    const type = mapWireChartType(chart.chartType);
    if (type === CoreAnalyticsChartType.MultiMetricSpline) {
      return invalid('each chart tab must declare a single metric');
    }
    tabs.push({
      key,
      chartKey,
      metricId: chart.metric,
      labelOverride: toSduiText(rawTab.tabLabel ?? chart.titleKey),
      tooltipOverride: toSduiText(chart.definitionTooltipKey),
      chartType: type,
      overrides: parseOverrides(chart.overrides),
      titleByGranularity: textByGranularity(chart.titleKeyByGranularity),
      tooltipByGranularity: textByGranularity(chart.definitionTooltipKeyByGranularity),
    });
  }
  if (tabs.length === 0) {
    return null;
  }

  return {
    type: 'TabbedChart',
    id: isString(node.id) ? node.id : isString(node.chartKey) ? node.chartKey : undefined,
    title: toSduiText(node.titleKey ?? node.titleLabel) ?? '',
    tooltip: toSduiText(node.definitionTooltipKey ?? node.tooltipLabel),
    tabs,
  };
};

const parseTableNode = (node: JsonRecord): AnalyticsSduiTableNode | null => {
  if (node.sort !== undefined || node.columns !== undefined) {
    return invalid('custom table columns and sorting are not supported');
  }
  const metrics = toStringArray(node.metrics);
  if (metrics.length > 1 || (metrics.length && node.metric !== undefined)) {
    return invalid('multi-metric tables are not supported');
  }
  // Older v1 templates described a single data column instead of a top-level metric.
  const columns = node.dataColumns ?? [];
  if (!Array.isArray(columns) || columns.length > 1) {
    return invalid('multi-metric tables are not supported');
  }
  const column: unknown = columns[0];
  if (column !== undefined && (!isRecord(column) || !isString(column.metric))) {
    return invalid('invalid table data column');
  }
  const topMetric = isString(node.metric) ? node.metric : metrics[0];
  if (column && topMetric && column.metric !== topMetric) {
    return invalid('multi-metric tables are not supported');
  }
  const metricId = topMetric ?? (column && isString(column.metric) ? column.metric : undefined);
  if (!metricId) {
    return invalid('table without metric');
  }
  const breakdownDimensionIds = Array.from(
    new Set([
      ...(isString(node.dimension) && node.dimension.length > 0 ? [node.dimension] : []),
      ...toStringArray(node.dimensions),
      ...toStringArray(node.breakdowns),
    ]),
  );

  return {
    type: 'Table',
    id: isString(node.id) ? node.id : isString(node.tableKey) ? node.tableKey : undefined,
    metricId,
    breakdownDimensionIds: breakdownDimensionIds.length > 0 ? breakdownDimensionIds : undefined,
    titleOverride: toSduiText(node.titleKey ?? node.titleLabel),
    tooltipOverride: toSduiText(node.definitionTooltipKey ?? node.tooltipLabel),
    overrides: parseOverrides(column?.overrides ?? node.overrides),
  };
};

const ROOT_SCOPE = Symbol('layout');
type ScopeId = string | typeof ROOT_SCOPE;
type MutableScopeBuilder = {
  syncToUrl?: boolean;
  inferredSelectors?: Set<'granularity' | 'breakdown'>;
  filterDimensions?: Set<string>;
  supportedRanges?: AnalyticsDateRangeType[];
  defaultRange?: AnalyticsDateRangeType;
  maxStartDateOffsetDays?: number;
  maxRangeDays?: number;
  endDateBehavior?: AnalyticsSduiScopeConfig['endDateBehavior'];
  maxEndDateOffset?: number;
  defaultGranularity?: AnalyticsGranularity;
  defaultBreakdown?: string[];
  granularityOptions?: AnalyticsGranularity[];
  supportedBreakdownDimensions?: string[];
  supportedAnnotationTypes?: AnalyticsAnnotationType[];
  defaultAnnotationTypes?: AnalyticsAnnotationType[];
};

const collectScopeByTargetGroup = (tree: JsonRecord): Map<ScopeId, AnalyticsSduiScopeConfig> => {
  const builders = new Map<ScopeId, MutableScopeBuilder>();
  const getBuilder = (groupId: ScopeId): MutableScopeBuilder => {
    const existing = builders.get(groupId);
    if (existing) {
      return existing;
    }
    const created: MutableScopeBuilder = {};
    builders.set(groupId, created);
    return created;
  };

  const walk = (node: unknown): void => {
    if (!isRecord(node)) {
      return;
    }
    const kind = node.kind;
    const targetGroup = isString(node.targetGroup) ? node.targetGroup : ROOT_SCOPE;

    if (kind === 'DateRangeSelector' && targetGroup) {
      const b = getBuilder(targetGroup);
      if (node.syncToUrl === true) {
        b.syncToUrl = true;
      }
      if (node.pickerType && node.pickerType !== 'dateRange') {
        return invalid(`unsupported pickerType ${JSON.stringify(node.pickerType)}`);
      }
      if (node.excludeEndDateInRange === true) {
        return invalid('unsupported date picker end exclusion');
      }
      if (
        node.endDateBehavior !== undefined &&
        node.endDateBehavior !== 'CurrentTime' &&
        node.endDateBehavior !== 'LatestAvailableForMetrics'
      ) {
        return invalid('unknown endDateBehavior');
      }
      b.endDateBehavior = node.endDateBehavior;
      if (node.maxEndDateOffset !== undefined) {
        b.maxEndDateOffset = readDayCount(node.maxEndDateOffset);
      }
      const ranges = toStringArray(node.supportedRanges).map((v) =>
        isDateRangeType(v) ? v : invalid(`unknown date range ${v}`),
      );
      if (ranges.length > 0) {
        b.supportedRanges = ranges;
      }
      if (isString(node.defaultRange) && isDateRangeType(node.defaultRange)) {
        b.defaultRange = node.defaultRange;
      }
      if (node.maxStartDateOffsetDays !== undefined) {
        b.maxStartDateOffsetDays = readDayCount(node.maxStartDateOffsetDays);
      }
      if (node.maxRangeDays !== undefined) {
        b.maxRangeDays = readDayCount(node.maxRangeDays);
      }
    } else if (kind === 'Drawer' && targetGroup) {
      const b = getBuilder(targetGroup);
      b.filterDimensions ??= new Set();
      for (const dimension of toStringArray(node.dimensions)) {
        b.filterDimensions.add(dimension);
      }
    } else if (kind === 'Selector' && targetGroup) {
      const b = getBuilder(targetGroup);
      if (node.constraints !== undefined && node.binding !== 'granularity') {
        return invalid('constraints are supported only on granularity selectors');
      }
      const binding = node.binding;
      if (binding === 'granularity') {
        const gran = unwrapLiteral(node.defaultValue);
        if (gran !== undefined) {
          b.defaultGranularity =
            isString(gran) && isGranularity(gran) ? gran : invalid('invalid default granularity');
        }
        const grans = toStringArray(node.options).map((v) =>
          isGranularity(v) ? v : invalid(`unknown granularity ${v}`),
        );
        if (grans.length > 0) {
          b.granularityOptions = grans;
        } else {
          (b.inferredSelectors ??= new Set()).add(binding);
        }
      } else if (binding === 'breakdown') {
        const initial = unwrapLiteral(node.defaultValue);
        if (initial !== undefined) {
          b.defaultBreakdown = isString(initial) ? [initial] : toStringArray(initial);
        }
        const dims = toStringArray(node.options);
        if (dims.length > 0) {
          b.supportedBreakdownDimensions = dims;
        } else {
          (b.inferredSelectors ??= new Set()).add(binding);
        }
      } else if (binding === 'annotations') {
        const anns = toStringArray(node.options).filter(isAnnotationType);
        if (anns.length > 0) {
          b.supportedAnnotationTypes = anns;
        }
        const defaults = toStringArray(node.defaultValue).filter(isAnnotationType);
        if (defaults.length > 0) {
          b.defaultAnnotationTypes = defaults;
        }
      }
    }

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child);
      }
    }
  };

  walk(tree);

  const scopes = new Map<ScopeId, AnalyticsSduiScopeConfig>();
  for (const [groupId, b] of builders.entries()) {
    const scope: AnalyticsSduiScopeConfig = {
      ...(b.syncToUrl && {
        syncToUrl: true,
        ...(b.inferredSelectors && { inferredSelectors: [...b.inferredSelectors] }),
        supportedFilterDimensions: Array.from(b.filterDimensions ?? []),
      }),
      endDateBehavior: b.endDateBehavior,
      maxEndDateOffset: b.maxEndDateOffset,
      defaultGranularity: b.defaultGranularity,
      defaultBreakdown: b.defaultBreakdown,
      ...(b.supportedRanges || b.defaultRange
        ? {
            dateRangeConfig: {
              supportedRanges: b.supportedRanges ?? Object.values(AnalyticsDateRangeType),
              defaultRange:
                b.defaultRange ?? b.supportedRanges?.[0] ?? AnalyticsDateRangeType.Last28Days,
              maxStartDateOffsetDays: b.maxStartDateOffsetDays,
              maxRangeDays: b.maxRangeDays,
            },
            defaultDateRangeSelection: {
              type: 'Preset',
              rangeType:
                b.defaultRange ?? b.supportedRanges?.[0] ?? AnalyticsDateRangeType.Last28Days,
            },
          }
        : {}),
      ...(b.granularityOptions ? { granularityConfig: { options: b.granularityOptions } } : {}),
      ...(b.supportedBreakdownDimensions
        ? { supportedBreakdownDimensions: b.supportedBreakdownDimensions }
        : {}),
      ...(b.supportedAnnotationTypes
        ? { supportedAnnotationTypes: b.supportedAnnotationTypes }
        : {}),
      ...(b.defaultAnnotationTypes ? { defaultAnnotationTypes: b.defaultAnnotationTypes } : {}),
    };
    scopes.set(groupId, scope);
  }
  return scopes;
};

function parseConstraints(value: unknown) {
  const raw = unwrapLiteral(value);
  if (raw === undefined) {
    return undefined;
  }
  if (!isRecord(raw) || !Array.isArray(raw.rules)) {
    return invalid('invalid granularity constraints');
  }
  const groups: Partial<Record<AnalyticsGranularity, GranularityDurationConstraintRule[]>> = {};
  for (const rule of raw.rules) {
    if (!isRecord(rule) || !isString(rule.granularity) || !isGranularity(rule.granularity)) {
      return invalid('invalid constraint granularity');
    }
    const { minDurationMs, maxDurationMs } = rule;
    if (
      (minDurationMs !== undefined && typeof minDurationMs !== 'number') ||
      (maxDurationMs !== undefined && typeof maxDurationMs !== 'number')
    ) {
      return invalid('invalid constraint duration');
    }
    (groups[rule.granularity] ??= []).push({ minDurationMs, maxDurationMs });
  }
  return groups;
}

const parseControlNode = (node: JsonRecord): AnalyticsSduiControlNode | null => {
  const id = isString(node.id) ? node.id : undefined;
  if (node.kind === 'DateRangeSelector') {
    const ranges = toStringArray(node.supportedRanges).filter(isDateRangeType);
    return {
      type: 'DateRangeControl',
      label: toSduiText(node.label),
      id,
      dateRangeOptions: ranges.length > 0 ? ranges : undefined,
    };
  }
  if (node.kind === 'Drawer') {
    const dims = toStringArray(node.dimensions);
    return dims.length > 0
      ? {
          type: 'FilterTrigger',
          id,
          dimensionIds: dims,
          buttonLabel: toSduiText(node.label),
          drawerTitle: toSduiText(node.title),
        }
      : null;
  }
  if (node.kind === 'Selector') {
    if (node.binding === 'granularity') {
      const grans = toStringArray(node.options).filter(isGranularity);
      return {
        type: 'GranularityControl',
        constraints: parseConstraints(node.constraints),
        id,
        granularityOptions: grans.length > 0 ? grans : undefined,
      };
    }
    if (node.binding === 'breakdown') {
      const dims = toStringArray(node.options);
      return {
        type: 'BreakdownControl',
        id,
        dimensionIds: dims.length > 0 ? dims : undefined,
      };
    }
    if (node.binding === 'annotations') {
      return { type: 'AnnotationsControl', id };
    }
    return invalid(`unsupported selector binding ${String(node.binding)}`);
  }
  return null;
};

const parseControlBarGroup = (group: JsonRecord): Map<ScopeId, AnalyticsSduiControlBarNode> => {
  type Column = 'leftControls' | 'rightControls';
  const byScope = new Map<
    ScopeId,
    Record<Column, AnalyticsSduiControlNode[]> & { filterDimensions: Set<string> }
  >();
  const collectFrom = (node: unknown, column: Column): void => {
    if (!isRecord(node)) {
      return invalid('invalid control');
    }
    if (node.kind === 'Group') {
      for (const child of Array.isArray(node.children) ? node.children : []) {
        collectFrom(child, column);
      }
      return;
    }
    const parsed = parseControlNode(node);
    if (!parsed) {
      return invalid(`unsupported control ${String(node.kind)}`);
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return invalid(`unsupported children of ${String(node.kind)}`);
    }
    const target = isString(node.targetGroup) ? node.targetGroup : ROOT_SCOPE;
    const controls = byScope.get(target) ?? {
      leftControls: [],
      rightControls: [],
      filterDimensions: new Set<string>(),
    };
    controls[column].push(parsed);
    if (parsed.type === 'FilterTrigger') {
      for (const dim of parsed.dimensionIds) {
        controls.filterDimensions.add(dim);
      }
    }
    byScope.set(target, controls);
  };

  const children = Array.isArray(group.children) ? group.children : [];
  for (const child of children) {
    collectFrom(
      child,
      isRecord(child) && child.kind === 'Group' && child.id === 'RightControls'
        ? 'rightControls'
        : 'leftControls',
    );
  }

  return new Map(
    Array.from(byScope, ([scope, { leftControls, rightControls, filterDimensions }]) => [
      scope,
      {
        type: 'ControlBar',
        id: isString(group.id) ? group.id : undefined,
        ...(leftControls.length > 0 ? { leftControls } : {}),
        ...(rightControls.length > 0 ? { rightControls } : {}),
        ...(filterDimensions.size > 0
          ? {
              filterChips: {
                type: 'FilterChips',
                dimensionIds: [...filterDimensions],
              },
            }
          : {}),
      },
    ]),
  );
};

type Scopes = {
  readonly configs: ReadonlyMap<ScopeId, AnalyticsSduiScopeConfig>;
  readonly bars: Map<ScopeId, AnalyticsSduiControlBarNode[]>;
};
function wrapScope(
  content: AnalyticsSduiNode,
  id: string | undefined,
  scopes: Scopes,
): AnalyticsSduiNode {
  const bars = id && scopes.bars.get(id);
  if (!id || !bars) {
    return content;
  }
  scopes.bars.delete(id);
  return {
    type: 'GroupScope',
    id,
    scope: scopes.configs.get(id) ?? {},
    children: [...bars, content],
  };
}
const convertTreeNode = (node: unknown, scopesByGroup: Scopes): AnalyticsSduiNode | null => {
  if (!isRecord(node)) {
    return invalid('invalid layout child');
  }
  const kind = node.kind;
  const id = isString(node.id) ? node.id : undefined;
  if (kind === 'AnalyticsChart') {
    return node.chartType === 'Table' ? parseTableNode(node) : parseChartNode(node);
  }
  if (kind === 'AnalyticsTabbedChart') {
    return parseTabbedChartNode(node);
  }
  if (kind === 'AnalyticsTable') {
    return parseTableNode(node);
  }
  if (kind === 'Tabs') {
    const rawTabs: readonly unknown[] = Array.isArray(node.children) ? node.children : [];
    const tabs: AnalyticsSduiSurfaceTabSpec[] = [];
    for (let i = 0; i < rawTabs.length; i += 1) {
      const rawTab = rawTabs[i];
      if (!isRecord(rawTab) || rawTab.kind !== 'Tab') {
        return invalid('expected Tabs children of kind Tab');
      }
      const tabId = isString(rawTab.id) ? rawTab.id : `tab-${i}`;
      const tabChildren = (Array.isArray(rawTab.children) ? rawTab.children : [])
        .map((child) => convertTreeNode(child, scopesByGroup))
        .filter((child): child is AnalyticsSduiNode => child !== null);
      const content = wrapScope(
        { type: 'SurfaceLayout', id: tabId, children: tabChildren },
        tabId,
        scopesByGroup,
      );
      tabs.push({
        id: tabId,
        label: toSduiText(rawTab.title ?? rawTab.label) ?? tabId,
        content,
      });
    }
    return tabs.length > 0 ? { type: 'SurfaceLayout', id, tabs } : null;
  }
  if (kind === 'Group') {
    if (node.variant === 'controlBar') {
      return null; // Mounted exactly once inside its target's state scope.
    }
    const rawChildren: readonly unknown[] = Array.isArray(node.children) ? node.children : [];
    if (node.variant === 'chartGrid' || node.variant === 'fullWidth') {
      const items: AnalyticsSduiChartGridItemNode[] = [];
      for (let i = 0; i < rawChildren.length; i += 1) {
        const rawChild = rawChildren[i];
        if (!isRecord(rawChild)) {
          continue;
        }
        if (
          rawChild.kind === 'Group' &&
          rawChild.variant === 'fullWidth' &&
          !(isString(rawChild.id) && scopesByGroup.bars.has(rawChild.id))
        ) {
          const innerChildren: readonly unknown[] = Array.isArray(rawChild.children)
            ? rawChild.children
            : [];
          for (let j = 0; j < innerChildren.length; j += 1) {
            const convertedInner = convertTreeNode(innerChildren[j], scopesByGroup);
            if (convertedInner) {
              items.push({
                type: 'ChartGridItem',
                id: `${isString(rawChild.id) ? rawChild.id : 'full'}-${j}`,
                colSpan: 12,
                child: convertedInner,
              });
            }
          }
          continue;
        }
        const converted = convertTreeNode(rawChild, scopesByGroup);
        if (converted) {
          items.push({
            type: 'ChartGridItem',
            id: converted.id ? `${converted.id}-item` : `grid-item-${i}`,
            colSpan: node.variant === 'fullWidth' || rawChild.variant === 'fullWidth' ? 12 : 6,
            child: converted,
          });
        }
      }
      return wrapScope({ type: 'ChartGrid', id, items }, id, scopesByGroup);
    }

    const children = rawChildren
      .map((child) => convertTreeNode(child, scopesByGroup))
      .filter((child): child is AnalyticsSduiNode => child !== null);
    if (children.length === 0) {
      const title = toSduiText(node.title);
      if (title) {
        return {
          type: 'SectionHeader',
          id,
          title,
          subtitle: toSduiText(node.description),
        };
      }
      return null;
    }
    return wrapScope(
      {
        type: 'SurfaceLayout',
        id,
        title: toSduiText(node.title),
        description: toSduiText(node.description),
        children,
      },
      id,
      scopesByGroup,
    );
  }
  return invalid(`unsupported layout kind ${String(kind)} (${id ?? 'unnamed'})`);
};

// Evaluate literal visibility before collecting controls or validating references in hidden subtrees.
function visibleTree(node: unknown): JsonRecord | null {
  if (!isRecord(node)) {
    return invalid('expected layout node');
  }
  const when = unwrapLiteral(node.when);
  if (when === false) {
    return null;
  }
  if (when !== undefined && when !== true) {
    return invalid('non-literal when is not supported');
  }
  if (node.children === undefined) {
    return node;
  }
  if (!Array.isArray(node.children)) {
    return invalid('expected children array');
  }
  return { ...node, children: node.children.map(visibleTree).filter((child) => child !== null) };
}

function collectBars(tree: JsonRecord) {
  const bars = new Map<ScopeId, AnalyticsSduiControlBarNode[]>();
  const walk = (node: JsonRecord): void => {
    if (node.variant === 'controlBar') {
      for (const [id, bar] of parseControlBarGroup(node)) {
        bars.set(id, [...(bars.get(id) ?? []), bar]);
      }
    } else if (Array.isArray(node.children)) {
      node.children.forEach(walk);
    }
  };
  walk(tree);
  return bars;
}

function headerLinks(raw: unknown) {
  const links = unwrapLiteral(raw);
  if (links === undefined) {
    return undefined;
  }
  if (!isRecord(links)) {
    return invalid('invalid descriptionLinks');
  }
  return Object.fromEntries(
    Object.entries(links).map(([key, link]) => {
      if (!isRecord(link) || !isString(link.url) || !isSafeDescriptionLinkUrl(link.url)) {
        return invalid(`invalid description link ${key}`);
      }
      return [
        key,
        {
          url: link.url,
          isExternal: link.isExternal === true,
          text: isString(link.text) ? link.text : undefined,
        },
      ];
    }),
  );
}

/** Call at the fetch boundary (e.g. React Query select); no transport is assumed. */
export const adaptConfigDrivenFormTemplate = (input: unknown): AnalyticsSduiDocument => {
  if (!isRecord(input)) {
    return invalid('expected form envelope or layout');
  }
  let wire: unknown = input;
  if ('configDrivenForm' in input) {
    const form = input.configDrivenForm;
    if (!isRecord(form) || !isRecord(form.props) || !isRecord(form.props.layout)) {
      return invalid('missing configDrivenForm.props.layout.literal');
    }
    wire = form.props.layout.literal;
  }
  if (!isRecord(wire) || !isRecord(wire.tree) || wire.tree.kind !== 'Layout') {
    return invalid('missing layout.tree (Layout)');
  }
  const metadata = wire.analyticsMetadata;
  if (!isRecord(metadata) || metadata.version !== 1) {
    return invalid('missing hydrated analyticsMetadata version 1');
  }
  const metrics = readMetrics(metadata.metrics);
  const dimensions = readDimensions(metadata.dimensions);
  const operations = wire.operations;
  if (operations !== undefined && !isOperations(operations)) {
    return invalid('invalid operations version or entries');
  }
  const tree = visibleTree(wire.tree);
  if (!tree) {
    return invalid('hidden root layout');
  }
  const scopes = { configs: collectScopeByTargetGroup(tree), bars: collectBars(tree) };
  const children: AnalyticsSduiNode[] = [];
  let header: JsonRecord | undefined;
  for (const raw of Array.isArray(tree.children) ? tree.children : []) {
    if (
      isRecord(raw) &&
      raw.kind === 'Group' &&
      raw.id === 'Header' &&
      (!Array.isArray(raw.children) || !raw.children.length)
    ) {
      header = raw;
    } else {
      const node = convertTreeNode(raw, scopes);
      if (node) {
        children.push(node);
      }
    }
  }
  const rootBars = scopes.bars.get(ROOT_SCOPE) ?? [];
  scopes.bars.delete(ROOT_SCOPE);
  if (scopes.bars.size) {
    return invalid(`missing targetGroup ${[...scopes.bars.keys()].join(', ')}`);
  }
  const root = {
    type: 'SurfaceLayout',
    id: isString(wire.name) ? wire.name : undefined,
    title: toSduiText(header?.title),
    description: toSduiText(header?.description),
    descriptionLinkUnderline: header?.descriptionLinkUnderline === true,
    descriptionLinks: headerLinks(header?.descriptionLinks),
    children: [...rootBars, ...children],
  } as const;
  for (const id of collectMetricIdsFromSduiNode(root, true)) {
    if (!Object.hasOwn(metrics, id)) {
      return invalid(`missing metadata for metric ${id}`);
    }
    requireNumericSduiMetric(metrics[id]);
  }
  return {
    version: 1,
    identity: JSON.stringify([wire.name, wire.version]),
    metrics,
    dimensions,
    operations,
    rootScope: scopes.configs.get(ROOT_SCOPE),
    root,
  };
};
