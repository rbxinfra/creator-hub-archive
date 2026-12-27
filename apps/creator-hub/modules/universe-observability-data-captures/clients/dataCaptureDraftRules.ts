import type {
  CreatorConfigsPublicApiRepository,
  CreatorConfigsPublicApiRequestOptions,
} from '@modules/clients/creatorConfigsPublicApi';

/** The public API repository that holds data capture requests, in its `TargetedDataCaptures` namespace. */
export const DATA_CAPTURE_REPOSITORY: CreatorConfigsPublicApiRepository = 'DataCaptureConfig';

export const dataCaptureRepositoryOptions = (
  universeId: number,
): CreatorConfigsPublicApiRequestOptions => ({
  universeId: String(universeId),
  repository: DATA_CAPTURE_REPOSITORY,
});
