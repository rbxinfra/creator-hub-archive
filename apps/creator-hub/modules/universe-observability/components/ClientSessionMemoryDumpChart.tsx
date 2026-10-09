/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental analytics-ui card container. */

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
  EmptyChart,
  SingleChartCardContainer,
  TreemapChart,
} from '@rbx/analytics-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import useClientSessionMemoryDump from '../hooks/useClientSessionMemoryDump';
import { FRESH_DUMP_CLASS_NAME, STALE_DUMP_CLASS_NAME } from '../utils/clientSessionDumpStaleness';
import ClientSessionDumpLoadingIndicator from './ClientSessionDumpLoadingIndicator';

const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];

type ClientSessionMemoryDumpChartProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly titleLabel: string;
};

const ClientSessionMemoryDumpChart: FC<ClientSessionMemoryDumpChartProps> = ({
  universeId,
  sessionId,
  titleLabel,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    data: sections,
    isAvailable,
    isError,
    isPending,
    isStale,
  } = useClientSessionMemoryDump({
    universeId,
    sessionId,
  });

  const memorySnapshotLabel = tPendingTranslation(
    'Memory snapshot',
    'Root label for a client session memory dump treemap.',
    translationKey('Label.ClientSessionMemorySnapshot', TranslationNamespace.ServerManagement),
  );
  const notCapturedLabel = tPendingTranslation(
    'No memory dump was captured during this second.',
    'Empty state for a client session memory dump when the selected second falls outside every captured range.',
    translationKey('Message.ClientSessionMemoryNotCaptured', TranslationNamespace.ServerManagement),
  );
  const noSectionsLabel = tPendingTranslation(
    'No memory was reported during this second.',
    'Empty state for a client session memory dump when the selected second has no memory sections.',
    translationKey('Message.ClientSessionMemoryNoSections', TranslationNamespace.ServerManagement),
  );
  const loadErrorLabel = tPendingTranslation(
    'Memory dump could not be loaded.',
    'Error shown when a client session memory dump fails to load.',
    translationKey('Message.ClientSessionMemoryLoadError', TranslationNamespace.ServerManagement),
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
    if (!sections?.length) {
      return { status: ChartAbnormalStatus.NoData, description: noSectionsLabel };
    }
    return undefined;
  }, [
    isAvailable,
    isError,
    isPending,
    loadErrorLabel,
    noSectionsLabel,
    notCapturedLabel,
    sections,
  ]);

  // Top-level sections have no parent, so the treemap adds a root named after `rootName`.
  const data = useMemo<SingleTreemapSeries>(
    () =>
      (sections ?? []).map(({ id, megabytes, name, parentId }) => ({
        id,
        name,
        value: megabytes,
        parent: parentId,
      })),
    [sections],
  );

  const formatTooltip = useCallback(({ name, percentage, value }: TreemapTooltipContext) => {
    const percentageLabel = percentage === undefined ? '' : ` (${percentage.toFixed(1)}%)`;
    return `<strong>${name}</strong><br/>${value.toFixed(2)} MB${percentageLabel}`;
  }, []);
  const formatDataLabel = useCallback<DataLabelsFormatter>(({ y }) => `${y.toFixed(2)} MB`, []);

  return (
    <SingleChartCardContainer
      abnormalState={abnormalState}
      chartSummarySpecs={NO_CHART_SUMMARIES}
      headerActions={isStale ? <ClientSessionDumpLoadingIndicator /> : undefined}
      titleLabel={titleLabel}>
      <div aria-busy={isStale} className={isStale ? STALE_DUMP_CLASS_NAME : FRESH_DUMP_CLASS_NAME}>
        {/* The treemap does not clear itself in an abnormal state the way series charts do, so an
            empty chart holds the card's height under the placeholder instead. */}
        {abnormalState ? (
          <EmptyChart height={CARD_GRID_CARD_CONTENT_HEIGHT_PX} />
        ) : (
          <TreemapChart
            chartStyleMode={ChartStyleMode.Normal}
            data={data}
            formatDataLabel={formatDataLabel}
            height={CARD_GRID_CARD_CONTENT_HEIGHT_PX}
            rootName={memorySnapshotLabel}
            tooltipFormatter={formatTooltip}
          />
        )}
      </div>
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionMemoryDumpChart, [
  TranslationNamespace.ServerManagement,
]);
