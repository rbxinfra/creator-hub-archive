import type {
  CaptureObject as ApiCaptureObject,
  CaptureQueryRequest as ApiCaptureQueryRequest,
  ClientMetadata as ApiClientMetadata,
  ServerMetadata as ApiServerMetadata,
} from '@rbx/client-analytics-data-capture-management-api/v1';
import { omitUndefined } from '@modules/universe-observability/types/filterSchemaHelpers';
import {
  CaptureSurface,
  type CaptureObject,
  type CaptureQueryRequest,
  type ClientMetadata,
  type ServerMetadata,
} from '../types/dataCapture';

/** The generated client marks every optional field `| null`. The module's types use `undefined`. */
const orUndefined = <TValue>(value: TValue | null | undefined): TValue | undefined =>
  value ?? undefined;

/** Maps the module's filter shape to the management API's query body. */
export const toApiCaptureQueryRequest = ({
  captureRequestKey,
  ...request
}: CaptureQueryRequest): ApiCaptureQueryRequest => {
  const trimmedKey = captureRequestKey?.trim();
  return {
    ...request,
    // A blank key is rejected by the API, and it matches nothing the page can select.
    captureRequestKeys: trimmedKey ? [trimmedKey] : undefined,
  };
};

const toClientMetadata = (metadata: ApiClientMetadata): ClientMetadata =>
  omitUndefined({
    clientVersion: orUndefined(metadata.clientVersion),
    memoryCapacityMb: orUndefined(metadata.memoryCapacityMb),
    memoryUsagePercentage: orUndefined(metadata.memoryUsagePercentage),
    sessionDurationSeconds: orUndefined(metadata.sessionDurationSeconds),
    platform: orUndefined(metadata.platform),
    operatingSystem: orUndefined(metadata.operatingSystem),
    aggFps: orUndefined(metadata.aggFps),
  });

const toServerMetadata = (metadata: ApiServerMetadata): ServerMetadata =>
  omitUndefined({
    serverType: orUndefined(metadata.serverType),
    memoryUsagePercentage: orUndefined(metadata.memoryUsagePercentage),
    aggFps: orUndefined(metadata.aggFps),
    targetingHighMemorySignal: orUndefined(metadata.targetingHighMemorySignal),
    uptimeSeconds: orUndefined(metadata.uptimeSeconds),
  });

/**
 * Maps one capture from the management API's response to the module's shape.
 *
 * Returns `undefined` for a capture the page cannot open: a client capture with no session id, or
 * a server capture with no job id. The API leaves both ids optional.
 */
export const fromApiCaptureObject = (capture: ApiCaptureObject): CaptureObject | undefined => {
  const sessionId = orUndefined(capture.sessionId);
  const jobId = orUndefined(capture.jobId);
  const shared = {
    captureId: capture.captureId,
    resourceType: capture.resourceType,
    resourceId: capture.resourceId,
    dataSource: capture.dataSource,
    captureTrigger: capture.captureTrigger,
    placeId: capture.placeId,
    placeVersion: capture.placeVersion,
    collectedAt: capture.collectedAt,
    ...omitUndefined({
      captureRequestKey: orUndefined(capture.captureRequestKey),
      engineVersion: orUndefined(capture.engineVersion),
      microProfiler:
        capture.microProfiler == null
          ? undefined
          : omitUndefined({
              frameCount: orUndefined(capture.microProfiler.frameCount),
              durationMs: orUndefined(capture.microProfiler.durationMs),
            }),
      sceneAnalysis:
        capture.sceneAnalysis == null
          ? undefined
          : { queries: capture.sceneAnalysis.queries ?? [] },
      clientMetadata:
        capture.clientMetadata == null ? undefined : toClientMetadata(capture.clientMetadata),
      serverMetadata:
        capture.serverMetadata == null ? undefined : toServerMetadata(capture.serverMetadata),
    }),
  };

  if (capture.surface === CaptureSurface.Client) {
    return sessionId === undefined
      ? undefined
      : { ...shared, surface: CaptureSurface.Client, sessionId, ...omitUndefined({ jobId }) };
  }
  return jobId === undefined
    ? undefined
    : { ...shared, surface: CaptureSurface.Server, jobId, ...omitUndefined({ sessionId }) };
};

/** Maps a response's captures, leaving out the ones the page cannot open. */
export const fromApiCaptureObjects = (
  captures: readonly ApiCaptureObject[] | null | undefined,
): CaptureObject[] =>
  (captures ?? []).flatMap((capture) => {
    const mapped = fromApiCaptureObject(capture);
    return mapped === undefined ? [] : [mapped];
  });
