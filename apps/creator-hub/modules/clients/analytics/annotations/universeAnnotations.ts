import { AlertsApi } from '@rbx/client-analytics-alert-control-plane/v1';
import { createClientConfiguration } from '../../utils/createClientConfiguration';
import { parseSdkIncidentDetail } from '../analyticsAlertControlPlane';
import { ChartResourceType } from '../analyticsRAQIShared';
import type {
  Annotation,
  AnnotationsClient,
  CustomAlertAnnotationItem,
  GetCustomAlertAnnotationRequest,
} from './annotations';
import { getAnnotations, getIconThumbnails } from './universeAnnotationTransport';

export { getAnnotations, getIconThumbnails };

const analyticsAlertControlPlaneApi = new AlertsApi(
  createClientConfiguration('analytics-alert-control-plane', 'bedev2'),
);

const getCustomAlertAnnotation = async (
  { resource, startUtc, endUtc }: GetCustomAlertAnnotationRequest,
  signal?: AbortSignal,
): Promise<CustomAlertAnnotationItem[]> => {
  if (resource.type !== ChartResourceType.Universe) {
    return [];
  }
  if (!Number.isFinite(resource.id) || resource.id <= 0) {
    return [];
  }

  const incidents = await analyticsAlertControlPlaneApi.alertsGetAlertIncidents(
    {
      resourceType: ChartResourceType.Universe,
      resourceId: String(resource.id),
      startTime: startUtc,
      endTime: endUtc,
    },
    { signal },
  );

  // Lift the SDK's nested `alertConfig` block to top-level fields so we read
  // from the new authoritative source (analytics-alerts PR #54). We stop at
  // the raw lift (no `refineRawAlertConfigFields`): the configured-alert
  // incident annotation adapter runs its own metric/severity normalization
  // and tolerates unknown values, while `refineRawAlertConfigFields` would
  // throw the entire incident on any unknown enum.
  return incidents.map(parseSdkIncidentDetail).map((incident) => ({
    incidentId: incident.id,
    alertId: incident.alertId,
    alertName: incident.alertName,
    metric: incident.metric,
    severity: incident.severity,
    description: incident.description,
    interval: incident.interval,
    // Window-aligned bounds; precise opened/resolved timestamps stay on the
    // full incident detail for the alert history table.
    startUtc: incident.openedWindowStartAt,
    endUtc: incident.resolvedWindowStartAt,
    filter: incident.filter,
    breakdown: incident.breakdown,
    condition: incident.condition,
  }));
};

export type UniverseAnnotationsClient = AnnotationsClient & {
  // Returns the associated thumbnail URLs for a list of icon asset IDs.
  getIconThumbnails: (request: {
    iconAssetIds: number[];
  }) => Promise<{ [assetId: number]: string }>;
};

export const universeAnnotationsClient: UniverseAnnotationsClient = {
  getAnnotations,
  getIconThumbnails,
  getCustomAlertAnnotation,
};

export type { Annotation };

export default universeAnnotationsClient;
