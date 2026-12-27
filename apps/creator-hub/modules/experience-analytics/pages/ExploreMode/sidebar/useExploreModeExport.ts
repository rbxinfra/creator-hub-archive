import { useCallback, useState, useSyncExternalStore } from 'react';
import type GenericCsvExporter from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import type { ChartConfiguratorChartType } from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorChartTypes';
import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';

type ExporterGetter = () => GenericCsvExporter;

type ExporterSnapshot = {
  readonly sourceKey: string | null;
  readonly getExporter: ExporterGetter | null;
};

const EMPTY_EXPORTER_SNAPSHOT: ExporterSnapshot = {
  sourceKey: null,
  getExporter: null,
};

const createExporterStore = () => {
  let snapshot = EMPTY_EXPORTER_SNAPSHOT;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    publish: (sourceKey: string | null, getExporter: ExporterGetter | null) => {
      if (snapshot.sourceKey === sourceKey && snapshot.getExporter === getExporter) {
        return;
      }
      snapshot = { sourceKey, getExporter };
      listeners.forEach((listener) => listener());
    },
  };
};

type UseExploreModeExportArgs = {
  readonly displayMetric: TChartConfiguratorMetrics | null;
  readonly specJson: string;
  readonly selectedChartType: ChartConfiguratorChartType;
};

export default function useExploreModeExport({
  displayMetric,
  specJson,
  selectedChartType,
}: UseExploreModeExportArgs) {
  const [exporterStore] = useState(createExporterStore);
  const exporterSnapshot = useSyncExternalStore(
    exporterStore.subscribe,
    exporterStore.getSnapshot,
    exporterStore.getSnapshot,
  );
  const exportSourceKey = displayMetric && specJson ? `${selectedChartType}:${specJson}` : null;

  const onChartDataUpdated = useCallback(
    ({ chartState, exporter }: { chartState: GenericChartState; exporter: GenericCsvExporter }) => {
      const isChartUnavailable =
        chartState.isDataLoading || chartState.isResponseFailed || chartState.isUserForbidden;
      exporterStore.publish(
        exportSourceKey,
        isChartUnavailable || exporter.hasEmptyData ? null : () => exporter,
      );
    },
    [exportSourceKey, exporterStore],
  );
  const canExport =
    exportSourceKey !== null &&
    exporterSnapshot.sourceKey === exportSourceKey &&
    exporterSnapshot.getExporter !== null;
  const handleExport = useCallback(() => {
    const currentSnapshot = exporterStore.getSnapshot();
    if (
      exportSourceKey === null ||
      currentSnapshot.sourceKey !== exportSourceKey ||
      currentSnapshot.getExporter === null
    ) {
      return;
    }
    const exporter = currentSnapshot.getExporter();
    if (!exporter.hasEmptyData) {
      exporter.download({});
    }
  }, [exportSourceKey, exporterStore]);

  const onTableExporterReady = useCallback(
    (getExporter: ExporterGetter | null) => {
      // The table getter is null when there is no data to export, so its
      // presence is enough to drive the download action.
      exporterStore.publish(exportSourceKey, getExporter);
    },
    [exportSourceKey, exporterStore],
  );

  return { canExport, handleExport, onChartDataUpdated, onTableExporterReady };
}
