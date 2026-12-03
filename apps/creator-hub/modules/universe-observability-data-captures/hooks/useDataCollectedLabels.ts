import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MAX_MEMORY_USAGE_PERCENTAGE,
  MIN_MEMORY_USAGE_PERCENTAGE,
} from '../constants/dataCaptureFormConstants';
import { CaptureSceneQuery, CaptureServerType } from '../types/dataCapture';

const useDataCollectedLabels = () => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo(() => {
    const numberRangeError = (min: number, max: number) =>
      tPendingTranslation(
        'Enter a number from {min} to {max}.',
        'Validation message when a number is outside its allowed range. {min} and {max} are the smallest and largest allowed values, already formatted.',
        translationKey('Error.NumberOutOfRange', TranslationNamespace.Analytics),
        { min: String(min), max: String(max) },
      );
    return {
      surfaceGroup: tPendingTranslation(
        'Client or server captures',
        'Accessible name for the Client and Server chips on the Data collected tab.',
        translationKey(
          'Label.DataCollected.SurfaceGroup',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      clientChip: tPendingTranslation(
        'Client',
        'Client surface on the Data collected tab. Used for the Client chip and the Client filter group.',
        translationKey(
          'Label.DataCollected.Surface.Client',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      serverChip: tPendingTranslation(
        'Server',
        'Server surface on the Data collected tab. Used for the Server chip and the Server filter group.',
        translationKey(
          'Label.DataCollected.Surface.Server',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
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
      sceneQueries: {
        [CaptureSceneQuery.ScriptMemory]: tPendingTranslation(
          'Script memory',
          'Scene analysis query for script memory.',
          translationKey('Label.DataCapture.Query.ScriptMemory', TranslationNamespace.Analytics),
        ),
        [CaptureSceneQuery.TriangleComposition]: tPendingTranslation(
          'Triangle composition',
          'Scene analysis query for triangle composition.',
          translationKey(
            'Label.DataCapture.Query.TriangleComposition',
            TranslationNamespace.Analytics,
          ),
        ),
        [CaptureSceneQuery.AnimationMemory]: tPendingTranslation(
          'Animation memory',
          'Scene analysis query for animation memory.',
          translationKey('Label.DataCapture.Query.AnimationMemory', TranslationNamespace.Analytics),
        ),
        [CaptureSceneQuery.AudioMemory]: tPendingTranslation(
          'Audio memory',
          'Scene analysis query for audio memory.',
          translationKey('Label.DataCapture.Query.AudioMemory', TranslationNamespace.Analytics),
        ),
        [CaptureSceneQuery.UnparentedInstances]: tPendingTranslation(
          'Unparented instances',
          'Scene analysis query for unparented instances.',
          translationKey(
            'Label.DataCapture.Query.UnparentedInstances',
            TranslationNamespace.Analytics,
          ),
        ),
        [CaptureSceneQuery.InstanceComposition]: tPendingTranslation(
          'Instance composition',
          'Scene analysis query for instance composition on a collected capture.',
          translationKey(
            'Label.DataCollected.Query.InstanceComposition',
            TranslationNamespace.AnalyticsObservability,
          ),
        ),
      },
      captureTime: tPendingTranslation(
        'Capture time',
        'Column heading for when a data capture was taken.',
        translationKey(
          'Label.DataCollected.CaptureTime',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      dataType: tPendingTranslation(
        'Data type',
        'Column heading for the surface, data source, and frame count or scene query of a collected capture.',
        translationKey('Label.DataCollected.DataType', TranslationNamespace.AnalyticsObservability),
      ),
      place: translate(translationKey('Label.Dimension.Place', TranslationNamespace.Analytics)),
      aggFps: tPendingTranslation(
        'Frame rate at capture',
        'Label for the aggregated frame rate recorded when a capture was taken.',
        translationKey('Label.DataCollected.AggFps', TranslationNamespace.AnalyticsObservability),
      ),
      memoryUsageAtCapture: tPendingTranslation(
        'Memory usage at capture',
        'Column heading for the memory usage percentage recorded when a capture was taken.',
        translationKey(
          'Label.DataCollected.MemoryUsage',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      requestKey: tPendingTranslation(
        'Key',
        'Label for the data capture key field.',
        translationKey('Label.DataCapture.Key', TranslationNamespace.Analytics),
      ),
      view: tPendingTranslation(
        'View',
        'Button that opens the client session or game server a collected capture came from.',
        translationKey('Action.ViewDataCapture', TranslationNamespace.AnalyticsObservability),
      ),
      download: tPendingTranslation(
        'Download',
        'Button that downloads the file of a collected capture.',
        translationKey('Action.DownloadDataCapture', TranslationNamespace.AnalyticsObservability),
      ),
      downloadError: tPendingTranslation(
        'Could not download the capture, please try again later.',
        'Message shown when downloading the file of a collected capture fails.',
        translationKey(
          'Description.DataCaptureDownloadFailed',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      noData: translate(translationKey('Label.NoData', TranslationNamespace.Analytics)),
      metric: translate(translationKey('Label.Metric', TranslationNamespace.Analytics)),
      memoryCapacity: translate(
        translationKey('Label.MemoryCapacity', TranslationNamespace.ServerManagement),
      ),
      sessionDuration: translate(
        translationKey(
          'Label.ClientSessionBrowserSessionDuration',
          TranslationNamespace.ServerManagement,
        ),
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
      engineVersion: tPendingTranslation(
        'Engine version',
        'Filter for the engine version a capture was taken on. Matched exactly.',
        translationKey(
          'Label.DataCollected.EngineVersion',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      engineVersionsError: tPendingTranslation(
        'Could not load engine versions, please try again later.',
        'Error shown when engine version options fail to load in the data collected filter drawer.',
        translationKey(
          'Description.EngineVersionsLoadFailed',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      serverType: translate(
        translationKey('ServerListTable.Filter.ServerType', TranslationNamespace.ServerManagement),
      ),
      // A player's private server is the server list's VIP server.
      serverTypes: {
        [CaptureServerType.Public]: translate(
          translationKey(
            'ServerListTable.Filter.ServerType.Public',
            TranslationNamespace.ServerManagement,
          ),
        ),
        [CaptureServerType.Private]: translate(
          translationKey(
            'ServerListTable.Filter.ServerType.Vip',
            TranslationNamespace.ServerManagement,
          ),
        ),
        [CaptureServerType.Reserved]: translate(
          translationKey(
            'ServerListTable.Filter.ServerType.Reserved',
            TranslationNamespace.ServerManagement,
          ),
        ),
        [CaptureServerType.TeamCreate]: translate(
          translationKey(
            'ServerListTable.Filter.ServerType.TeamCreate',
            TranslationNamespace.ServerManagement,
          ),
        ),
        [CaptureServerType.TeamTest]: translate(
          translationKey(
            'ServerListTable.Filter.ServerType.TeamTest',
            TranslationNamespace.ServerManagement,
          ),
        ),
      },
      selectOption: translate(
        translationKey(
          'ServerListTable.Filter.Dropdown.Placeholder',
          TranslationNamespace.ServerManagement,
        ),
      ),
      numberRangeError,
      memoryUsageError: numberRangeError(MIN_MEMORY_USAGE_PERCENTAGE, MAX_MEMORY_USAGE_PERCENTAGE),
      minutesSuffix: translate(translationKey('Label.MinsSuffix', TranslationNamespace.Analytics)),
      megabytesSuffix: translate(
        translationKey('Label.MegabytesSuffix', TranslationNamespace.Analytics),
      ),
      minPlaceholder: translate(
        translationKey('Label.Dimension.AggregationType.Min', TranslationNamespace.Analytics),
      ),
      maxPlaceholder: translate(
        translationKey('Label.Dimension.AggregationType.Max', TranslationNamespace.Analytics),
      ),
      emptyTitle: tPendingTranslation(
        'No data collected',
        'Empty state heading on the Data collected tab when no captures match.',
        translationKey('Title.EmptyDataCollected', TranslationNamespace.AnalyticsObservability),
      ),
      emptyDescription: tPendingTranslation(
        'Captures from your requests show up here.',
        'Empty state body on the Data collected tab when no captures match.',
        translationKey(
          'Description.EmptyDataCollected',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      missingRequestTitle: tPendingTranslation(
        'Data capture request not found',
        'Empty state heading on the Data collected tab when the linked request no longer exists.',
        translationKey(
          'Title.MissingDataCaptureRequest',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      missingRequestDescription: tPendingTranslation(
        'This request is no longer available. Choose Client or Server to browse collected data.',
        'Empty state body on the Data collected tab when the linked request no longer exists.',
        translationKey(
          'Description.MissingDataCaptureRequest',
          TranslationNamespace.AnalyticsObservability,
        ),
      ),
      percentSuffix: '%',
    };
  }, [tPendingTranslation, translate]);
};

export type DataCollectedLabels = ReturnType<typeof useDataCollectedLabels>;

export default useDataCollectedLabels;
