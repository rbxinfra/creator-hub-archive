'use memo';

import type { FC, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers';
import { closestCenter } from '@dnd-kit/collision';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { RAQIV2Dimension, RAQIV2UIPseudoDimension } from '@rbx/creator-analytics/configured';
import { Button, IconButton, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { createElementDragGhost } from '@modules/charts-generic/tables/tableColumnDragDom';
import {
  LinkedTableColumnDragGhost,
  TableColumnDragOverlay,
} from '@modules/charts-generic/tables/TableColumnDragGhost';
import { RestrictToTableColumnReorderBoundary } from '@modules/charts-generic/tables/tableColumnDragModifiers';
import type { ReorderAnimationItems } from '@modules/charts-generic/tables/tableColumnReorderAnimation';
import {
  SORTABLE_TRANSITION_DISABLED,
  finishCssTransitions,
} from '@modules/charts-generic/tables/tableColumnReorderAnimation';
import useTableColumnReorderSurface from '@modules/charts-generic/tables/useTableColumnReorderSurface';
import type { RAQIV2ChartResource, RAQIV2QueryFilter } from '@modules/clients/analytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import legacyFiltersToRAQIV2 from '../../../adapters/legacyFiltersToRAQIV2';
import { withoutSupersededDimensions } from '../../../chartConfigurator/ChartConfiguratorDimensions';
import type { TChartConfiguratorMetrics } from '../../../chartConfigurator/chartConfiguratorMetricsConfig';
import type {
  UIFilterDimension,
  UIFilters,
} from '../../../layout/ExperienceAnalyticsPageControlBar/filterUtils';
import type { ComputedMetric, ComputedMetricSourceFilter } from '../../../types/ComputedMetric';
import {
  MAX_TABLE_METRIC_COLUMNS,
  type AnalyticsTableMetricColumn,
} from '../../RAQIV2/table/AnalyticsTableMetricColumn';
import type { SourceFilterDimensionsByMetric } from '../ChartConfiguratorEquationBuilder';
import ChartConfiguratorMetricSourceCard, {
  type ExploreModeMetricSourceFilterDrawerConfig,
} from '../ChartConfiguratorMetricSourceCard';
import {
  applyCollapseToFilters,
  buildSeededComputedMetricFromSimple,
  collapseComputedMetricToSimple,
  stripSourceOwnedFilters,
} from '../computedMetricUrlOwnership';
import ChartConfiguratorComputedMetricColumn from './ChartConfiguratorComputedMetricColumn';

// Generic helper preserves each discriminated-union variant: spreading a
// `RAQIV2QueryFilter` and overriding `values` would otherwise widen the
// element type and break the dimension ↔ values pairing.
const cloneQueryFilter = <T extends RAQIV2QueryFilter>(filter: T): T => ({
  ...filter,
  values: filter.values.slice(),
});

const cloneQueryFilters = (filters: readonly RAQIV2QueryFilter[]): readonly RAQIV2QueryFilter[] =>
  filters.map(cloneQueryFilter);

const sourceFiltersToUIFilters = (filters: readonly RAQIV2QueryFilter[] | undefined): UIFilters => {
  if (!filters?.length) {
    return [];
  }
  return filters.map((filter) => ({
    dimension: filter.dimension as UIFilterDimension,
    values: [...filter.values],
  }));
};

const isComputedMetricSourceFilter = (
  filter: RAQIV2QueryFilter,
): filter is ComputedMetricSourceFilter =>
  filter.dimension !== RAQIV2Dimension.CustomEventName &&
  filter.dimension !== RAQIV2UIPseudoDimension.AggregationType &&
  filter.dimension !== RAQIV2UIPseudoDimension.PercentileType;

export const setTableColumnOperationsEnabled = (
  column: AnalyticsTableMetricColumn,
  enabled: boolean,
): AnalyticsTableMetricColumn => {
  if (enabled && column.type === 'metric') {
    const uiFilters = sourceFiltersToUIFilters(column.filters);
    const seededMetric = column.metric
      ? buildSeededComputedMetricFromSimple(
          column.metric,
          uiFilters,
          legacyFiltersToRAQIV2(uiFilters),
        )
      : null;
    const sourceFilters = legacyFiltersToRAQIV2(stripSourceOwnedFilters(uiFilters)).filter(
      isComputedMetricSourceFilter,
    );
    return {
      type: 'formula',
      key: column.key,
      metric:
        seededMetric && sourceFilters.length > 0
          ? {
              ...seededMetric,
              sources: [{ ...seededMetric.sources[0], filters: sourceFilters }],
            }
          : seededMetric,
    };
  }
  if (!enabled && column.type === 'formula') {
    const firstSource = column.metric?.sources[0];
    if (!firstSource) {
      return { type: 'metric', key: column.key, metric: null };
    }
    const collapse = collapseComputedMetricToSimple({
      sources: [{ ...firstSource, filters: undefined }],
      formula: firstSource.key,
    });
    if (!collapse) {
      return { type: 'metric', key: column.key, metric: null };
    }
    const filters = legacyFiltersToRAQIV2(
      applyCollapseToFilters(sourceFiltersToUIFilters(firstSource.filters), collapse),
    );
    return {
      type: 'metric',
      key: column.key,
      metric: collapse.metric,
      ...(filters.length > 0 ? { filters } : {}),
    };
  }
  return column;
};

type ChartConfiguratorAdditionalMetricColumnsProps = {
  /**
   * Ordered table metric columns.
   */
  columns: readonly AnalyticsTableMetricColumn[];
  onColumnsChange: (next: AnalyticsTableMetricColumn[]) => void;
  /**
   * Metrics available for column selection. Caller is responsible for already
   * filtering this to metrics that support all currently selected breakdown
   * dimensions.
   */
  availableMetrics: TChartConfiguratorMetrics[];
  sourceFilterResource?: RAQIV2ChartResource;
  sourceFilterDimensionsByMetric?: SourceFilterDimensionsByMetric;
};

const DRAG_ACTIVATION_DISTANCE_PX = 5;
const TABLE_COLUMN_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: DRAG_ACTIVATION_DISTANCE_PX }),
    ],
  }),
  KeyboardSensor,
];
const VERTICAL_SORTABLE_MODIFIERS = [RestrictToVerticalAxis, RestrictToTableColumnReorderBoundary];
const DRAGGED_CARD_OPACITY = 0.5;

const getColumnCardReorderItems = (
  container: HTMLElement,
  columnKeys: readonly string[],
): ReorderAnimationItems => {
  const cardsByKey = new Map(
    Array.from(container.querySelectorAll<HTMLElement>('[data-table-column-card-key]'), (card) => [
      card.dataset.tableColumnCardKey,
      card,
    ]),
  );
  return new Map(
    columnKeys.flatMap((columnKey) => {
      const card = cardsByKey.get(columnKey);
      return card ? [[columnKey, { measure: card, targets: [card] }]] : [];
    }),
  );
};

type SortableTableColumnProps = {
  readonly id: string;
  readonly index: number;
  readonly dragLabel: string;
  readonly children: (dragHandle: ReactNode) => ReactNode;
};

const SortableTableColumn: FC<SortableTableColumnProps> = ({ id, index, dragLabel, children }) => {
  const { handleRef, ref } = useSortable({
    id,
    index,
    collisionDetector: closestCenter,
    modifiers: VERTICAL_SORTABLE_MODIFIERS,
    // Cards animate through the linked reorder surface, which also follows table drags.
    transition: SORTABLE_TRANSITION_DISABLED,
  });
  const stopDragHandleEventPropagation = useCallback(
    (event: KeyboardEvent<HTMLButtonElement> | MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
    },
    [],
  );

  return (
    <div ref={ref} data-table-column-card-key={id}>
      {children(
        <IconButton
          ref={handleRef}
          icon='icon-regular-six-dots-two-column-grid'
          variant='Utility'
          size='Small'
          ariaLabel={dragLabel}
          onClick={stopDragHandleEventPropagation}
          onKeyDown={stopDragHandleEventPropagation}
        />,
      )}
    </div>
  );
};

const ChartConfiguratorAdditionalMetricColumns: FC<
  ChartConfiguratorAdditionalMetricColumnsProps
> = ({
  columns,
  onColumnsChange,
  availableMetrics,
  sourceFilterResource,
  sourceFilterDimensionsByMetric,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  // Per-component monotonic counter so newly-added column slots get a stable
  // React key that is unique across the lifetime of this component instance.
  // Using a ref (rather than a module-level mutable counter) keeps multiple
  // mounted instances independent and avoids cross-instance leakage in tests.
  const nextColumnKeySeedRef = useRef(0);
  const makeColumnKey = useCallback((): string => {
    nextColumnKeySeedRef.current += 1;
    return `tableCol_${Date.now().toString(36)}_${nextColumnKeySeedRef.current}`;
  }, []);
  const addColumnLabel = tPendingTranslation(
    'Add column',
    'Button label to add another metric column to the table.',
    translationKey('Action.ExploreMode.AddColumn', TranslationNamespace.Analytics),
  );
  const reorderColumnLabel = tPendingTranslation(
    'Reorder metric column',
    'Accessible label for a table metric column drag handle.',
    translationKey('Action.ExploreMode.ReorderTableColumn', TranslationNamespace.Analytics),
  );
  const useOperationsLabel = tPendingTranslation(
    'Use operations',
    'Toggle label to enable computed metric operations in the chart configuration.',
    translationKey('Label.ExploreMode.UseOperations', TranslationNamespace.Analytics),
  );

  const [expandedColumnKey, setExpandedColumnKey] = useState<string | null>(null);
  // The card a drag collapsed; it skips the collapse animation so the drag starts on a settled layout.
  const [dragCollapsedColumnKey, setDragCollapsedColumnKey] = useState<string | null>(null);

  const handleAddMetric = useCallback(() => {
    const next: AnalyticsTableMetricColumn[] = [
      ...columns,
      { type: 'metric', key: makeColumnKey(), metric: null },
    ];
    onColumnsChange(next);
    setExpandedColumnKey(next.at(-1)?.key ?? null);
  }, [columns, onColumnsChange, makeColumnKey]);

  const handleRemove = useCallback(
    (index: number) => {
      const next = columns.filter((_, i) => i !== index);
      onColumnsChange(next);
      setExpandedColumnKey((currentKey) =>
        currentKey === columns[index]?.key ? null : currentKey,
      );
    },
    [columns, onColumnsChange],
  );

  const handleMetricChange = useCallback(
    (index: number, metric: TChartConfiguratorMetrics | null) => {
      const next: AnalyticsTableMetricColumn[] = columns.map((column, i) => {
        if (i !== index || column.type !== 'metric') {
          return column;
        }
        return {
          ...column,
          metric,
          ...(metric === null ? { filters: undefined } : {}),
        };
      });
      onColumnsChange(next);
    },
    [columns, onColumnsChange],
  );

  const handleFormulaChange = useCallback(
    (index: number, metric: ComputedMetric | null) => {
      const next: AnalyticsTableMetricColumn[] = columns.map((column, i) =>
        i === index && column.type === 'formula' ? { ...column, metric } : column,
      );
      onColumnsChange(next);
    },
    [columns, onColumnsChange],
  );

  const handleOperationsChange = useCallback(
    (index: number, enabled: boolean) => {
      const next = columns.map((column, currentIndex): AnalyticsTableMetricColumn => {
        if (currentIndex !== index) {
          return column;
        }
        return setTableColumnOperationsEnabled(column, enabled);
      });
      onColumnsChange(next);
    },
    [columns, onColumnsChange],
  );

  const handleFiltersChange = useCallback(
    (index: number, nextFilters: UIFilters) => {
      const nextSourceFilters = cloneQueryFilters(legacyFiltersToRAQIV2(nextFilters));
      const next: AnalyticsTableMetricColumn[] = columns.map((column, i) => {
        if (i !== index || column.type !== 'metric') {
          return column;
        }
        return {
          ...column,
          filters: nextSourceFilters.length > 0 ? nextSourceFilters : undefined,
        };
      });
      onColumnsChange(next);
    },
    [columns, onColumnsChange],
  );

  const handleClearFilters = useCallback(
    (index: number) => {
      const next: AnalyticsTableMetricColumn[] = columns.map((column, i) =>
        i === index && column.type === 'metric' ? { ...column, filters: undefined } : column,
      );
      onColumnsChange(next);
    },
    [columns, onColumnsChange],
  );

  const getSourceFilterDrawerConfigForMetric = useCallback(
    (
      metric: TChartConfiguratorMetrics | null,
      sourceFilters: UIFilters,
    ): ExploreModeMetricSourceFilterDrawerConfig | undefined => {
      if (!metric || !sourceFilterResource) {
        return undefined;
      }
      const dimensions = withoutSupersededDimensions(
        sourceFilterDimensionsByMetric?.[metric] ?? [],
        sourceFilters.map((filter) => filter.dimension),
      );
      if (dimensions.length === 0) {
        return undefined;
      }
      return { resource: sourceFilterResource, dimensions };
    },
    [sourceFilterResource, sourceFilterDimensionsByMetric],
  );

  const canAddColumn = columns.length < MAX_TABLE_METRIC_COLUMNS;
  const cardListRef = useRef<HTMLDivElement>(null);
  const columnKeys = useMemo(() => columns.map((column) => column.key), [columns]);
  const columnIndexByKey = useMemo(
    () => new Map(columns.map((column, index) => [column.key, index])),
    [columns],
  );
  const handleColumnOrderChange = useCallback(
    (nextKeys: readonly string[]) => {
      const columnsByKey = new Map(columns.map((column) => [column.key, column]));
      onColumnsChange(nextKeys.flatMap((key) => columnsByKey.get(key) ?? []));
    },
    [columns, onColumnsChange],
  );
  // Also runs when a linked table drag starts, so the card ghost is cloned collapsed.
  const collapseExpandedColumn = useCallback(() => {
    if (expandedColumnKey === null) {
      return;
    }
    flushSync(() => {
      setExpandedColumnKey(null);
      setDragCollapsedColumnKey(expandedColumnKey);
    });
    // dnd-kit sizes the drag overlay and its bounds from the card as it starts,
    // so the card must not still be mid-collapse.
    const container = cardListRef.current;
    const card = container
      ? getColumnCardReorderItems(container, [expandedColumnKey]).get(expandedColumnKey)?.measure
      : undefined;
    if (card) {
      finishCssTransitions(card);
    }
  }, [expandedColumnKey]);
  const {
    columnKeys: orderedColumnKeys,
    reordering,
    ghostRef,
    linkedDrag,
  } = useTableColumnReorderSurface({
    surfaceId: 'configurator',
    axis: 'y',
    columnKeys,
    onColumnOrderChange: handleColumnOrderChange,
    containerRef: cardListRef,
    getItems: getColumnCardReorderItems,
    createGhost: createElementDragGhost,
    placeholderOpacity: DRAGGED_CARD_OPACITY,
    onBeforeDrag: collapseExpandedColumn,
  });
  // The preview order during a drag; edits still address the committed column index.
  const orderedColumns = useMemo(() => {
    const columnsByKey = new Map(columns.map((column) => [column.key, column]));
    return (orderedColumnKeys ?? columnKeys).flatMap((key) => columnsByKey.get(key) ?? []);
  }, [columnKeys, columns, orderedColumnKeys]);

  const cards = useMemo(
    () =>
      orderedColumns.map((column, displayIndex) => {
        const index = columnIndexByKey.get(column.key) ?? displayIndex;
        const canRemove = columns.length > 1;
        const sourceFilters =
          column.type === 'metric' ? sourceFiltersToUIFilters(column.filters) : [];
        const onToggleExpand = () => {
          setDragCollapsedColumnKey(null);
          setExpandedColumnKey((currentKey) => (currentKey === column.key ? null : column.key));
        };
        const collapseInstantly = dragCollapsedColumnKey === column.key;
        const operationsToggle = (
          <Toggle
            label={useOperationsLabel}
            size='Medium'
            isChecked={column.type === 'formula'}
            onCheckedChange={(enabled) => handleOperationsChange(index, enabled)}
            placement='Start'
          />
        );
        const renderCard = (dragHandle: ReactNode) =>
          column.type === 'formula' ? (
            <ChartConfiguratorComputedMetricColumn
              variableKey={String(displayIndex + 1)}
              metric={column.metric}
              isExpanded={expandedColumnKey === column.key}
              onToggleExpand={onToggleExpand}
              onMetricChange={(metric) => handleFormulaChange(index, metric)}
              onRemove={canRemove ? () => handleRemove(index) : undefined}
              showDoneButton
              availableMetrics={availableMetrics}
              sourceFilterResource={sourceFilterResource}
              sourceFilterDimensionsByMetric={sourceFilterDimensionsByMetric}
              operationsToggle={operationsToggle}
              headerLeadingControl={dragHandle}
              hideBadge
              collapseInstantly={collapseInstantly}
            />
          ) : (
            <ChartConfiguratorMetricSourceCard
              variableKey={String(displayIndex + 1)}
              metric={column.metric}
              isExpanded={expandedColumnKey === column.key}
              onToggleExpand={onToggleExpand}
              onMetricChange={(metric) => handleMetricChange(index, metric)}
              onClearFilters={() => handleClearFilters(index)}
              sourceFilters={sourceFilters}
              onSourceFiltersChange={(filters) => handleFiltersChange(index, filters)}
              sourceFilterDrawerConfig={getSourceFilterDrawerConfigForMetric(
                column.metric,
                sourceFilters,
              )}
              onRemove={canRemove ? () => handleRemove(index) : undefined}
              showDoneButton
              availableMetrics={availableMetrics}
              filterSummary={column.filters
                ?.map((f) => `${f.dimension}: ${f.values.join(', ')}`)
                .join(' | ')}
              customEventResource={sourceFilterResource}
              beforeControls={operationsToggle}
              headerLeadingControl={dragHandle}
              hideBadge
              collapseInstantly={collapseInstantly}
            />
          );
        return (
          <SortableTableColumn
            key={column.key}
            id={column.key}
            index={displayIndex}
            dragLabel={reorderColumnLabel}>
            {renderCard}
          </SortableTableColumn>
        );
      }),
    [
      columnIndexByKey,
      columns.length,
      orderedColumns,
      expandedColumnKey,
      dragCollapsedColumnKey,
      handleMetricChange,
      handleClearFilters,
      handleFiltersChange,
      handleFormulaChange,
      getSourceFilterDrawerConfigForMetric,
      handleRemove,
      availableMetrics,
      sourceFilterResource,
      sourceFilterDimensionsByMetric,
      reorderColumnLabel,
      useOperationsLabel,
      handleOperationsChange,
    ],
  );

  return (
    <div className='flex flex-col gap-medium'>
      <DragDropProvider
        sensors={TABLE_COLUMN_SENSORS}
        onBeforeDragStart={reordering?.onBeforeDragStart}
        onDragOver={reordering?.onDragOver}
        onDragEnd={reordering?.onDragEnd}>
        <div
          ref={cardListRef}
          className='flex flex-col gap-medium'
          data-table-column-reorder-boundary>
          {cards}
        </div>
        <TableColumnDragOverlay ref={ghostRef} ghost={reordering?.ghost ?? null} variant='card' />
      </DragDropProvider>
      {linkedDrag ? (
        <LinkedTableColumnDragGhost
          popoverRef={linkedDrag.popoverRef}
          ghost={linkedDrag.ghost}
          variant='card'
        />
      ) : null}
      {canAddColumn && (
        <Button
          variant='Utility'
          size='Small'
          icon='icon-filled-plus-large'
          className='self-start'
          onClick={handleAddMetric}>
          {addColumnLabel}
        </Button>
      )}
    </div>
  );
};

export default ChartConfiguratorAdditionalMetricColumns;
