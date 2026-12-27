import { useCallback, useMemo, type FC } from 'react';
import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import { StatusBadge, type TStatusBadgeVariant } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import GenericTableV2 from '@modules/charts-generic/tables/GenericTableV2';
import type { TableColumnConfig } from '@modules/charts-generic/tables/types/GenericColumnType';
import { ColumnType } from '@modules/charts-generic/tables/types/GenericColumnType';
import type {
  CellDataType,
  TableConfig,
} from '@modules/charts-generic/tables/types/GenericTableType';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useObservabilityDimensionOptions from '@modules/universe-observability/hooks/useObservabilityDimensionOptions';
import useObservabilityPlaceOptions from '@modules/universe-observability/hooks/useObservabilityPlaceOptions';
import { SceneQuery } from '../types/dataCaptureConfig';
import { DataCaptureRequestStatus, type DataCaptureRequestRow } from '../types/dataCaptureRequest';
import {
  formatDataCaptureDataLabel,
  formatDataCaptureTargetingLines,
  type DataCaptureDisplayLabels,
  type DataCaptureTargetingPlace,
} from '../utils/formatDataCaptureRequest';
import DataCaptureRequestActions from './DataCaptureRequestActions';

type DataCaptureRequestStatusValue =
  (typeof DataCaptureRequestStatus)[keyof typeof DataCaptureRequestStatus];

const statusVariant: Record<DataCaptureRequestStatusValue, TStatusBadgeVariant> = {
  [DataCaptureRequestStatus.Requested]: 'Standard',
  [DataCaptureRequestStatus.Collecting]: 'Warning',
  [DataCaptureRequestStatus.Ready]: 'Success',
};

/** Name over id, with the version and a dot to the right of that stack. */
const TargetingPlaceRow: FC<{ place: DataCaptureTargetingPlace }> = ({ place }) => (
  <span className='flex items-center gap-xsmall'>
    <span className='flex flex-col'>
      {place.placeName === undefined ? null : <span>{place.placeName}</span>}
      <span className='text-caption-medium'>{place.placeId}</span>
    </span>
    {place.versionLabel === undefined ? null : <span>{`· ${place.versionLabel}`}</span>}
  </span>
);

enum DataCaptureRequestColumn {
  Status = 'status',
  Key = 'key',
  Data = 'data',
  Targeting = 'targeting',
  LastModified = 'lastModified',
  CollectedCount = 'collectedCount',
  Actions = 'actions',
}

type DataCaptureRequestsTableProps = {
  universeId: number;
  requests: DataCaptureRequestRow[];
};

const dataCaptureRequestsTableConfig: TableConfig<DataCaptureRequestColumn> = {
  tableBorder: false,
};

const labelForDimensionValue = (
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string,
): string => options.find((option) => option.value === value)?.label ?? value;

const DataCaptureRequestsTable: FC<DataCaptureRequestsTableProps> = ({ universeId, requests }) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const { places } = useObservabilityPlaceOptions(universeId > 0 ? universeId : undefined);
  const { options: platformOptions } = useObservabilityDimensionOptions(RAQIV2Dimension.Platform);
  const { options: operatingSystemOptions } = useObservabilityDimensionOptions(
    RAQIV2Dimension.OperatingSystem,
  );
  const labels = useMemo<DataCaptureDisplayLabels>(
    () => ({
      client: tPendingTranslation(
        'Client',
        'Client surface in a data capture request summary.',
        translationKey(
          'Label.DataCapture.Surface.Client',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      server: tPendingTranslation(
        'Server',
        'Server surface in a data capture request summary.',
        translationKey(
          'Label.DataCapture.Surface.Server',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      microprofiler: tPendingTranslation(
        'Microprofiler',
        'Microprofiler data type in a data capture request summary.',
        translationKey(
          'Label.DataCapture.DataType.Microprofiler',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      sceneAnalysis: tPendingTranslation(
        'Scene analysis',
        'Option for a scene analysis data capture.',
        translationKey('Label.DataCapture.DataType.SceneAnalysis', TranslationNamespace.Analytics),
      ),
      frameCount: (frameCount: number) =>
        tPendingTranslation(
          '{frameCount} frames',
          'Microprofiler frame count in a data capture request summary. {frameCount} is the number of frames.',
          translationKey(
            'Label.DataCapture.FrameCount.Value',
            TranslationNamespace.AnalyticsObservability,
          ),
          { frameCount: String(frameCount) },
        ),
      placeVersion: (version: string) =>
        translate(
          translationKey('Label.Dimension.PlaceVersion.Value', TranslationNamespace.Analytics),
          { versionNumber: version },
        ),
      sceneQueries: {
        [SceneQuery.ScriptMemory]: tPendingTranslation(
          'Script memory',
          'Scene analysis query for script memory.',
          translationKey('Label.DataCapture.Query.ScriptMemory', TranslationNamespace.Analytics),
        ),
        [SceneQuery.InstanceComposition]: tPendingTranslation(
          'Instance composition',
          'Scene analysis query for instance composition.',
          translationKey(
            'Label.DataCapture.Query.InstanceComposition',
            TranslationNamespace.Analytics,
          ),
        ),
        [SceneQuery.TriangleComposition]: tPendingTranslation(
          'Triangle composition',
          'Scene analysis query for triangle composition.',
          translationKey(
            'Label.DataCapture.Query.TriangleComposition',
            TranslationNamespace.Analytics,
          ),
        ),
        [SceneQuery.AnimationMemory]: tPendingTranslation(
          'Animation memory',
          'Scene analysis query for animation memory.',
          translationKey('Label.DataCapture.Query.AnimationMemory', TranslationNamespace.Analytics),
        ),
        [SceneQuery.AudioMemory]: tPendingTranslation(
          'Audio memory',
          'Scene analysis query for audio memory.',
          translationKey('Label.DataCapture.Query.AudioMemory', TranslationNamespace.Analytics),
        ),
        [SceneQuery.UnparentedInstances]: tPendingTranslation(
          'Unparented instances',
          'Scene analysis query for unparented instances.',
          translationKey(
            'Label.DataCapture.Query.UnparentedInstances',
            TranslationNamespace.Analytics,
          ),
        ),
      },
      sessionDuration: translate(
        translationKey(
          'Label.ClientSessionBrowserSessionDuration',
          TranslationNamespace.ServerManagement,
        ),
      ),
      memoryCapacity: translate(
        translationKey('Label.MemoryCapacity', TranslationNamespace.ServerManagement),
      ),
      memoryUsage: tPendingTranslation(
        'Memory usage',
        'Label for the minimum and maximum memory usage.',
        translationKey('Label.DataCapture.MemoryUsage', TranslationNamespace.Analytics),
      ),
      clientFrameRate: translate(translationKey('Title.ClientFps', TranslationNamespace.Analytics)),
      serverFrameRate: translate(
        translationKey('Label.Metric.ServerFrameRate', TranslationNamespace.Analytics),
      ),
      serverUptime: tPendingTranslation(
        'Server up time',
        'Label for the minimum and maximum server up time, in minutes.',
        translationKey('Label.DataCapture.ServerUptime', TranslationNamespace.Analytics),
      ),
      highMemorySignal: tPendingTranslation(
        'High memory signal',
        'Toggle for whether a server data capture targets the high memory signal.',
        translationKey('Label.DataCapture.HighMemorySignal', TranslationNamespace.Analytics),
      ),
      minutes: translate(translationKey('Label.MinsSuffix', TranslationNamespace.Analytics)),
      megabytes: translate(translationKey('Label.MegabytesSuffix', TranslationNamespace.Analytics)),
    }),
    [tPendingTranslation, translate],
  );
  const statusLabels = useMemo<Record<DataCaptureRequestStatusValue, string>>(
    () => ({
      [DataCaptureRequestStatus.Requested]: tPendingTranslation(
        'Requested',
        'Status of a data capture request that has not started collecting.',
        translationKey(
          'Label.DataCapture.Status.Requested',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      [DataCaptureRequestStatus.Collecting]: tPendingTranslation(
        'Collecting',
        'Status of a data capture request that is collecting data.',
        translationKey(
          'Label.DataCapture.Status.Collecting',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      [DataCaptureRequestStatus.Ready]: tPendingTranslation(
        'Ready',
        'Status of a data capture request whose collection is complete.',
        translationKey(
          'Label.DataCapture.Status.Ready',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
    }),
    [tPendingTranslation],
  );
  const columnConfigs = useMemo<TableColumnConfig<DataCaptureRequestColumn>[]>(
    () => [
      {
        columnKey: DataCaptureRequestColumn.Status,
        columnType: ColumnType.Other,
        titleKey: tPendingTranslation(
          'Status',
          'Column header for the status of a data capture request.',
          translationKey('Label.DataCapture.Status', TranslationNamespace.AnalyticsObservability),
        ),
        widthWeight: 10,
      },
      {
        columnKey: DataCaptureRequestColumn.Key,
        columnType: ColumnType.Text,
        titleKey: tPendingTranslation(
          'Key',
          'Label for the data capture key field.',
          translationKey('Label.DataCapture.Key', TranslationNamespace.Analytics),
        ),
        widthWeight: 10,
      },
      {
        columnKey: DataCaptureRequestColumn.Data,
        columnType: ColumnType.Other,
        titleKey: tPendingTranslation(
          'Data',
          'Column header for the surface, data type, and frames or queries of a data capture request.',
          translationKey('Label.DataCapture.Data', TranslationNamespace.AnalyticsObservability),
        ),
      },
      {
        columnKey: DataCaptureRequestColumn.Targeting,
        columnType: ColumnType.Other,
        titleKey: tPendingTranslation(
          'Targeting',
          'Column header for the targeting constraints of a data capture request.',
          translationKey(
            'Label.DataCapture.Targeting',
            TranslationNamespace.AnalyticsObservability,
          ),
        ),
      },
      {
        columnKey: DataCaptureRequestColumn.LastModified,
        columnType: ColumnType.Timestamp,
        titleKey: translate(translationKey('Label.LastModified', TranslationNamespace.Analytics)),
      },
      {
        columnKey: DataCaptureRequestColumn.CollectedCount,
        columnType: ColumnType.Number,
        titleKey: tPendingTranslation(
          'Number of captures',
          'Label for how many times a data capture should run.',
          translationKey('Label.DataCapture.NumberOfCaptures', TranslationNamespace.Analytics),
        ),
        widthWeight: 10,
      },
      {
        columnKey: DataCaptureRequestColumn.Actions,
        columnType: ColumnType.Other,
        titleKey: translate(translationKey('Label.Actions', TranslationNamespace.Analytics)),
        titleOverride: '',
      },
    ],
    [tPendingTranslation, translate],
  );
  const resolvePlaceName = useCallback(
    (placeId: string) => places[placeId]?.placeName ?? undefined,
    [places],
  );
  const resolvePlatform = useCallback(
    (value: string) => labelForDimensionValue(platformOptions, value),
    [platformOptions],
  );
  const resolveOperatingSystem = useCallback(
    (value: string) => labelForDimensionValue(operatingSystemOptions, value),
    [operatingSystemOptions],
  );
  const rowData = useMemo(
    () =>
      requests.map((request) => {
        const targeting = formatDataCaptureTargetingLines(
          request.config,
          labels,
          resolvePlaceName,
          resolvePlatform,
          resolveOperatingSystem,
        );
        return new Map<DataCaptureRequestColumn, CellDataType>([
          [
            DataCaptureRequestColumn.Status,
            {
              type: ColumnType.Other,
              value: (
                <StatusBadge
                  label={statusLabels[request.status]}
                  variant={statusVariant[request.status]}
                  size='Small'
                />
              ),
            },
          ],
          [DataCaptureRequestColumn.Key, { type: ColumnType.Text, value: request.key }],
          [
            DataCaptureRequestColumn.Data,
            {
              type: ColumnType.Other,
              value: formatDataCaptureDataLabel(request.config, labels),
            },
          ],
          [
            DataCaptureRequestColumn.Targeting,
            {
              type: ColumnType.Other,
              value: (
                <div className='flex flex-col gap-xsmall'>
                  {targeting.place === undefined ? null : (
                    <TargetingPlaceRow place={targeting.place} />
                  )}
                  {targeting.lines.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </div>
              ),
            },
          ],
          [
            DataCaptureRequestColumn.LastModified,
            { type: ColumnType.Timestamp, value: request.lastModifiedTime },
          ],
          [
            DataCaptureRequestColumn.CollectedCount,
            { type: ColumnType.Number, value: request.collectedCount },
          ],
          [
            DataCaptureRequestColumn.Actions,
            {
              type: ColumnType.Other,
              value: (
                <DataCaptureRequestActions
                  universeId={universeId}
                  requestKey={request.key}
                  collectedCount={request.collectedCount}
                />
              ),
            },
          ],
        ]);
      }),
    [
      labels,
      requests,
      resolveOperatingSystem,
      resolvePlaceName,
      resolvePlatform,
      statusLabels,
      universeId,
    ],
  );
  const getRowKey = useCallback(
    (_row: Map<DataCaptureRequestColumn, CellDataType>, index: number) =>
      requests[index]?.key ?? String(index),
    [requests],
  );

  return (
    <GenericTableV2
      rowData={rowData}
      tableConfig={dataCaptureRequestsTableConfig}
      columnConfigs={columnConfigs}
      getRowKey={getRowKey}
      isDataLoading={false}
      isResponseFailed={false}
      isUserForbidden={false}
    />
  );
};

export default DataCaptureRequestsTable;
