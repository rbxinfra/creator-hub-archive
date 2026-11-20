import type { DataCollectedLabels } from '../hooks/useDataCollectedLabels';
import { CaptureDataSource, CaptureSurface, type CaptureObject } from '../types/dataCapture';

export const formatCaptureDataType = (
  capture: CaptureObject,
  labels: DataCollectedLabels,
): string => {
  const surface = capture.surface === CaptureSurface.Client ? labels.client : labels.server;
  if (capture.dataSource === CaptureDataSource.MicroProfiler) {
    const frameCount = capture.microProfiler?.frameCount;
    const detail =
      frameCount === undefined
        ? labels.microprofiler
        : `${labels.microprofiler}, ${labels.frameCount(frameCount)}`;
    return `${surface}, ${detail}`;
  }
  const queries = (capture.sceneAnalysis?.queries ?? [])
    .map((query) => labels.sceneQueries[query])
    .join(', ');
  return queries === ''
    ? `${surface}, ${labels.sceneAnalysis}`
    : `${surface}, ${labels.sceneAnalysis}, ${queries}`;
};

export const formatCaptureMeasurement = (
  value: number | undefined,
  suffix: string,
  noDataLabel: string,
): string => {
  if (value === undefined) {
    return noDataLabel;
  }
  return suffix === '' ? String(value) : `${value}${suffix}`;
};
