import { useCallback, useMemo, useState, type MouseEvent } from 'react';
import type { ChartCardHeaderAction } from '@rbx/analytics-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type GenericCsvExporter from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import { useDownloadAction } from '@modules/charts-generic/charts/GenericChartExportButton';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  ChartSourceQueryDialog,
  ChartSourceQueryMenuItem,
  type ChartSourceQuerySpec,
} from '../ChartOverflowMenu';

export function useChartDownloadMenuAction({
  kpiType,
  exporter,
  disabled,
}: {
  readonly kpiType: string;
  readonly exporter: GenericCsvExporter;
  readonly disabled?: boolean;
}) {
  const { onClick, tooltip } = useDownloadAction({ kpiType, exporter });
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const label = tPendingTranslation(
    'Download CSV',
    'Menu item label to download chart data as a CSV file.',
    translationKey('Action.ExploreMode.DownloadCsv', TranslationNamespace.Analytics),
  );
  return useMemo(
    () =>
      ({
        id: 'download',
        kind: 'button',
        label,
        onClick,
        tooltip,
        disabled,
        testId: 'chart-overflow-download-csv',
      }) as const,
    [disabled, label, onClick, tooltip],
  );
}

export function useViewSourceQueryHeaderAction(spec: ChartSourceQuerySpec): ChartCardHeaderAction {
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const label = tPendingTranslation(
    'View source query',
    'Menu item label to view the source query for the chart.',
    translationKey('Action.ExploreMode.ViewSourceQuery', TranslationNamespace.Analytics),
  );
  const handleOpenSourceDialog = useCallback((event: MouseEvent, closeMenu?: () => void) => {
    event.stopPropagation();
    setSourceDialogOpen(true);
    closeMenu?.();
  }, []);
  const handleCloseSourceDialog = useCallback(() => {
    setSourceDialogOpen(false);
  }, []);

  return useMemo(
    () => ({
      id: 'view-source-query',
      kind: 'custom',
      label,
      render: ({ closeMenu }: { closeMenu?: () => void } = {}) => (
        <ChartSourceQueryMenuItem onClick={(event) => handleOpenSourceDialog(event, closeMenu)} />
      ),
      renderOverlay: () => (
        <ChartSourceQueryDialog
          open={sourceDialogOpen}
          spec={spec}
          onClose={handleCloseSourceDialog}
        />
      ),
    }),
    [handleCloseSourceDialog, handleOpenSourceDialog, label, sourceDialogOpen, spec],
  );
}
