import type { RAQIV2QueryFilter } from '@modules/clients/analytics';
import { isValidArrayEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  getAllChartConfiguratorMetrics,
  type TChartConfiguratorMetrics,
} from '../chartConfigurator/chartConfiguratorMetricsConfig';
import { isComputedMetricAllowedForChartConfigurator } from '../chartConfigurator/resolveChartConfiguratorComputedMetricSources';
import {
  MAX_TABLE_METRIC_COLUMNS,
  type AnalyticsTableMetricColumn,
} from '../components/RAQIV2/table/AnalyticsTableMetricColumn';
import {
  deserializeComputedMetricFromQueryParam,
  serializeComputedMetricToQueryParam,
} from '../types/ComputedMetricQueryParam';
import {
  compressQueryParamPayload,
  decompressQueryParamPayload,
} from '../utils/compressedQueryParam';

type ExploreTableColumnsUrlInput = {
  readonly queryTableColumnsV1: string | string[] | null | undefined;
  readonly availableMetrics: readonly TChartConfiguratorMetrics[];
};

type SerializedExploreTableColumnV1 =
  | {
      readonly key: string;
      readonly type: 'metric';
      readonly metric: TChartConfiguratorMetrics;
      readonly filters?: readonly RAQIV2QueryFilter[];
    }
  | { readonly key: string; readonly type: 'formula'; readonly metric: string };

const CompressedExploreTableColumnsV1Prefix = 'tc1.';
const MaxExploreTableColumnsQueryParamLength = 32_768;
const MaxDecompressedExploreTableColumnsPayloadLength = 65_536;

export const isSerializedQueryFilterArray = (value: unknown): value is RAQIV2QueryFilter[] =>
  Array.isArray(value) &&
  value.every((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) {
      return false;
    }
    const candidate: { dimension?: unknown; values?: unknown } = entry;
    return (
      typeof candidate.dimension === 'string' &&
      Array.isArray(candidate.values) &&
      candidate.values.every((item: unknown) => typeof item === 'string')
    );
  });

const isSerializedTableColumnDocument = (
  value: unknown,
): value is { version: 1; columns: unknown[] } => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate: { version?: unknown; columns?: unknown } = value;
  return candidate.version === 1 && Array.isArray(candidate.columns);
};

/** Decodes the complete ordered table, including the primary column. */
export const deserializeExploreTableColumnsV1 = ({
  queryTableColumnsV1,
  availableMetrics,
}: ExploreTableColumnsUrlInput): AnalyticsTableMetricColumn[] | null => {
  const serialized = Array.isArray(queryTableColumnsV1)
    ? queryTableColumnsV1[0]
    : queryTableColumnsV1;
  if (!serialized) {
    return null;
  }
  const payload = serialized.startsWith(CompressedExploreTableColumnsV1Prefix)
    ? serialized.length <= MaxExploreTableColumnsQueryParamLength
      ? decompressQueryParamPayload(
          serialized.slice(CompressedExploreTableColumnsV1Prefix.length),
          MaxDecompressedExploreTableColumnsPayloadLength,
        )
      : null
    : serialized.length <= MaxDecompressedExploreTableColumnsPayloadLength
      ? serialized
      : null;
  if (!payload) {
    return null;
  }
  try {
    const document: unknown = JSON.parse(payload);
    if (
      !isSerializedTableColumnDocument(document) ||
      document.columns.length === 0 ||
      document.columns.length > MAX_TABLE_METRIC_COLUMNS
    ) {
      return null;
    }
    const keys = new Set<string>();
    const columns: AnalyticsTableMetricColumn[] = [];
    for (const entry of document.columns) {
      if (typeof entry !== 'object' || entry === null) {
        return null;
      }
      const candidate: { key?: unknown; type?: unknown; metric?: unknown; filters?: unknown } =
        entry;
      if (
        typeof candidate.key !== 'string' ||
        candidate.key.length === 0 ||
        candidate.key.length > 128 ||
        keys.has(candidate.key)
      ) {
        return null;
      }
      keys.add(candidate.key);
      if (candidate.type === 'metric') {
        if (
          typeof candidate.metric !== 'string' ||
          !isValidArrayEnumValue(availableMetrics, candidate.metric) ||
          (candidate.filters !== undefined && !isSerializedQueryFilterArray(candidate.filters))
        ) {
          return null;
        }
        columns.push({
          type: 'metric',
          key: candidate.key,
          metric: candidate.metric,
          ...(candidate.filters ? { filters: candidate.filters } : {}),
        });
        continue;
      }
      if (candidate.type !== 'formula' || typeof candidate.metric !== 'string') {
        return null;
      }
      const metric = deserializeComputedMetricFromQueryParam(candidate.metric);
      if (
        !metric ||
        !isComputedMetricAllowedForChartConfigurator({
          computedMetric: metric,
          allowedMetrics: availableMetrics,
        })
      ) {
        return null;
      }
      columns.push({ type: 'formula', key: candidate.key, metric });
    }
    return columns;
  } catch {
    return null;
  }
};

/** Editable configurator state may contain incomplete columns; navigation must use the strict wrapper below. */
export const serializeExploreTableColumnsV1 = (
  tableColumns: readonly AnalyticsTableMetricColumn[],
): string | null => {
  const completedColumns = tableColumns
    .slice(0, MAX_TABLE_METRIC_COLUMNS)
    .filter((column) => column.metric !== null);
  if (completedColumns.length === 0) {
    return null;
  }
  const serializedColumns = completedColumns.flatMap<SerializedExploreTableColumnV1>((column) => {
    if (column.metric === null) {
      return [];
    }
    if (column.type === 'metric') {
      return [
        {
          key: column.key,
          type: column.type,
          metric: column.metric,
          ...(column.filters ? { filters: column.filters } : {}),
        },
      ];
    }
    const serializedMetric = serializeComputedMetricToQueryParam(column.metric);
    return serializedMetric
      ? [{ key: column.key, type: column.type, metric: serializedMetric }]
      : [];
  });
  if (serializedColumns.length !== completedColumns.length) {
    return null;
  }
  const payload = JSON.stringify({ version: 1, columns: serializedColumns });
  return `${CompressedExploreTableColumnsV1Prefix}${compressQueryParamPayload(payload)}`;
};

/** A navigation link must preserve every column and be accepted by the destination decoder. */
export const serializeExploreTableColumnsForNavigation = (
  columns: readonly AnalyticsTableMetricColumn[],
): string | null => {
  if (
    columns.length === 0 ||
    columns.length > MAX_TABLE_METRIC_COLUMNS ||
    columns.some((column) => column.metric === null)
  ) {
    return null;
  }
  const serialized = serializeExploreTableColumnsV1(columns);
  const decoded = deserializeExploreTableColumnsV1({
    queryTableColumnsV1: serialized,
    availableMetrics: getAllChartConfiguratorMetrics(),
  });
  return decoded?.length === columns.length ? serialized : null;
};
