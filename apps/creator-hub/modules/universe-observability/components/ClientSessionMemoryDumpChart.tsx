import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import type {
  DataLabelsFormatter,
  SingleChartCardContainerProps,
  SingleTreemapSeries,
  TreemapTooltipContext,
} from '@rbx/analytics-ui';
import {
  ChartAbnormalStatus,
  ChartStyleMode,
  SingleChartCardContainer,
  TreemapChart,
} from '@rbx/analytics-ui';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import { useOptionalClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import useClientSessionMemoryDump from '../hooks/useClientSessionMemoryDump';
import {
  ClientSessionSceneAnalysisUnit,
  type ClientSessionSceneAnalysisQuery,
} from '../types/ClientSessionDump';
import { getSceneAnalysisDisplayNodes } from '../utils/clientSessionDumpParsers';
import SceneAnalysisDownloadButton from './SceneAnalysisDownloadButton';

const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];
const SCENE_ANALYSIS_ROOT_ID = '__scene_analysis_root__';
// Collapses tiny leaves (e.g. hundreds of 1–5 KB ModuleScripts) into an "Other" tile per parent.
const MIN_DISPLAY_PERCENTAGE = 0.5;
const PERCENT_MULTIPLIER = 100;

type ClientSessionMemoryDumpChartProps = {
  readonly universeId: number | undefined;
  readonly sessionId?: string | undefined;
  readonly jobId?: string;
  readonly titleLabel: string;
};

const ClientSessionMemoryDumpChart: FC<ClientSessionMemoryDumpChartProps> = ({
  universeId,
  sessionId,
  jobId,
  titleLabel,
}) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const timeline = useOptionalClientSessionTimeline();
  const {
    data: dump,
    captureId,
    sceneAnalysisQuery,
    matchingRanges,
    isAvailable,
    isError,
    isPending,
  } = useClientSessionMemoryDump({
    universeId,
    sessionId,
    jobId,
  });

  const { captureIdByQuery, queryOptions } = useMemo(() => {
    const byQuery = new Map<string, string>();
    const options: Array<{
      readonly query: ClientSessionSceneAnalysisQuery;
      readonly captureId: string;
    }> = [];
    for (const range of matchingRanges ?? []) {
      if (range.sceneAnalysisQuery !== undefined && !byQuery.has(range.sceneAnalysisQuery)) {
        byQuery.set(range.sceneAnalysisQuery, range.captureId);
        options.push({ query: range.sceneAnalysisQuery, captureId: range.captureId });
      }
    }
    return { captureIdByQuery: byQuery, queryOptions: options };
  }, [matchingRanges]);
  const hasMultipleQueries = queryOptions.length > 1;
  const activeQuery = dump?.query ?? sceneAnalysisQuery;
  const cardTitle =
    !hasMultipleQueries && activeQuery ? `${titleLabel} (${activeQuery})` : titleLabel;
  const nodes = useMemo(() => dump && getSceneAnalysisDisplayNodes(dump.nodes), [dump]);
  const unit = dump?.unit ?? ClientSessionSceneAnalysisUnit.Megabytes;

  const handleQueryChange = useCallback(
    (nextQuery: string) => {
      const nextCaptureId = captureIdByQuery.get(nextQuery);
      if (nextCaptureId !== undefined) {
        timeline?.selectCaptureId(nextCaptureId);
      }
    },
    [captureIdByQuery, timeline],
  );

  const queryPicker = useMemo(
    () =>
      hasMultipleQueries ? (
        <Dropdown
          size='Small'
          ariaLabel={titleLabel}
          placeholder={titleLabel}
          value={activeQuery}
          onValueChange={handleQueryChange}
          className='max-width-full'>
          <Menu>
            {queryOptions.map(({ query }) => (
              <MenuItem key={query} value={query} title={query} />
            ))}
          </Menu>
        </Dropdown>
      ) : undefined,
    [activeQuery, handleQueryChange, hasMultipleQueries, queryOptions, titleLabel],
  );

  const sceneAnalysisRootLabel = tPendingTranslation(
    'Scene analysis',
    'Root label for a client session Scene Analysis treemap.',
    translationKey(
      'Label.ClientSessionSceneAnalysisSnapshot',
      TranslationNamespace.ServerManagement,
    ),
  );
  const notCapturedLabel = tPendingTranslation(
    'No Scene Analysis was captured during this second.',
    'Empty state for a client session Scene Analysis chart when the selected second falls outside every captured range.',
    translationKey(
      'Message.ClientSessionSceneAnalysisNotCaptured',
      TranslationNamespace.ServerManagement,
    ),
  );
  const noSectionsLabel = tPendingTranslation(
    'No Scene Analysis data was reported during this second.',
    'Empty state for a client session Scene Analysis chart when the selected second has no nodes.',
    translationKey(
      'Message.ClientSessionSceneAnalysisNoData',
      TranslationNamespace.ServerManagement,
    ),
  );
  const loadErrorLabel = tPendingTranslation(
    'Scene Analysis could not be loaded.',
    'Error shown when a client session Scene Analysis capture fails to load.',
    translationKey(
      'Message.ClientSessionSceneAnalysisLoadError',
      TranslationNamespace.ServerManagement,
    ),
  );

  const abnormalState = useMemo<SingleChartCardContainerProps['abnormalState']>(() => {
    if (isError) {
      return { status: ChartAbnormalStatus.Error, description: loadErrorLabel };
    }
    if (isPending) {
      return { status: ChartAbnormalStatus.Loading };
    }
    if (!isAvailable) {
      return { status: ChartAbnormalStatus.NoData, description: notCapturedLabel };
    }
    if (!nodes?.length) {
      return { status: ChartAbnormalStatus.NoData, description: noSectionsLabel };
    }
    return undefined;
  }, [isAvailable, isError, isPending, loadErrorLabel, noSectionsLabel, nodes, notCapturedLabel]);

  // A Scene Analysis capture holds a single query tree whose root node names the query (e.g.
  // `AudioMemory`). `TreemapChart` strips a single root cleanly for its top breadcrumb; only wrap
  // under a synthetic root when the tree has a lone root with no children (which would otherwise
  // leave the canvas empty) or multiple roots (which would duplicate the breadcrumb).
  const data = useMemo<SingleTreemapSeries>(() => {
    if (!nodes?.length) {
      return [];
    }
    const roots = nodes.filter((node) => node.parentId === undefined);
    if (roots.length === 1 && nodes.length > 1) {
      return nodes.map(({ id, name, parentId, value }) => ({
        id,
        name,
        value,
        parent: parentId,
      }));
    }
    const rootName = activeQuery ?? sceneAnalysisRootLabel;
    const totalValue = roots.reduce((sum, { value }) => sum + value, 0);
    return [
      { id: SCENE_ANALYSIS_ROOT_ID, name: rootName, value: totalValue },
      ...nodes.map(({ id, name, parentId, value }) => ({
        id,
        name,
        value,
        parent: parentId ?? SCENE_ANALYSIS_ROOT_ID,
      })),
    ];
  }, [activeQuery, nodes, sceneAnalysisRootLabel]);

  const integerFormatter = useMemo(
    () => new Intl.NumberFormat(locale ?? Locale.English, { maximumFractionDigits: 0 }),
    [locale],
  );
  const decimalFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale ?? Locale.English, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  const formatMetricValue = useCallback(
    (value: number) => {
      if (unit === ClientSessionSceneAnalysisUnit.Instances) {
        return tPendingTranslation(
          '{count} instances',
          'Instance count shown in a Scene Analysis treemap tile and tooltip.',
          translationKey(
            'Label.ClientSessionSceneAnalysisInstances',
            TranslationNamespace.ServerManagement,
          ),
          { count: integerFormatter.format(Math.round(value)) },
        );
      }
      if (unit === ClientSessionSceneAnalysisUnit.Triangles) {
        return tPendingTranslation(
          '{count} triangles',
          'Triangle count shown in a Scene Analysis treemap tile and tooltip.',
          translationKey(
            'Label.ClientSessionSceneAnalysisTriangles',
            TranslationNamespace.ServerManagement,
          ),
          { count: integerFormatter.format(Math.round(value)) },
        );
      }
      return tPendingTranslation(
        '{value} MB',
        'Memory size in megabytes shown in a Scene Analysis treemap tile and tooltip.',
        translationKey(
          'Label.ClientSessionSceneAnalysisMegabytes',
          TranslationNamespace.ServerManagement,
        ),
        { value: decimalFormatter.format(value) },
      );
    },
    [decimalFormatter, integerFormatter, tPendingTranslation, unit],
  );

  const formatTooltip = useCallback(
    ({ name, percentage, value }: TreemapTooltipContext) => {
      const percentageLabel =
        percentage === undefined ? '' : ` (${(percentage * PERCENT_MULTIPLIER).toFixed(1)}%)`;
      return `<strong>${name}</strong><br/>${formatMetricValue(value)}${percentageLabel}`;
    },
    [formatMetricValue],
  );
  const formatDataLabel = useCallback<DataLabelsFormatter>(
    ({ y }) => formatMetricValue(y),
    [formatMetricValue],
  );

  return (
    <SingleChartCardContainer
      abnormalState={abnormalState}
      chartSummarySpecs={NO_CHART_SUMMARIES}
      chartControl={queryPicker}
      headerActions={
        <SceneAnalysisDownloadButton
          captureId={captureId}
          dump={isPending || isError || !isAvailable ? undefined : dump}
        />
      }
      titleLabel={cardTitle}>
      <TreemapChart
        chartStyleMode={ChartStyleMode.Normal}
        data={data}
        formatDataLabel={formatDataLabel}
        height={CARD_GRID_CARD_CONTENT_HEIGHT_PX}
        minDisplayPercentage={MIN_DISPLAY_PERCENTAGE}
        rootName={activeQuery ?? sceneAnalysisRootLabel}
        tooltipFormatter={formatTooltip}
      />
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionMemoryDumpChart, [
  TranslationNamespace.ServerManagement,
]);
