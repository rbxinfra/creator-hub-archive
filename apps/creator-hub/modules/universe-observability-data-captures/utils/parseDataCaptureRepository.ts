import type { CreatorConfigsPublicApiConfigRepositoryFull } from '@modules/clients/creatorConfigsPublicApi';
import { DataCaptureConfigSchema, withoutNullFields } from '../types/dataCaptureConfig';
import {
  DataCaptureRequestStatus,
  type DataCaptureCollectionState,
  type DataCaptureRequestRow,
} from '../types/dataCaptureRequest';

const defaultCollectionState: DataCaptureCollectionState = {
  status: DataCaptureRequestStatus.Requested,
  collectedCount: 0,
};

/** Keep entries whose value matches the config schema. Invalid values are dropped. */
export const parseDataCaptureRepository = (
  repository: CreatorConfigsPublicApiConfigRepositoryFull,
  collectionByKey: Readonly<Record<string, DataCaptureCollectionState>> = {},
): DataCaptureRequestRow[] =>
  Object.entries(repository.entries ?? {}).flatMap(([key, entry]) => {
    const parsed = DataCaptureConfigSchema.safeParse(withoutNullFields(entry.value));
    if (!parsed.success) {
      return [];
    }
    // Keys are free text, so a key like `constructor` must not read an inherited property.
    const collection =
      (Object.hasOwn(collectionByKey, key) ? collectionByKey[key] : undefined) ??
      defaultCollectionState;
    return [
      {
        key,
        lastModifiedTime: entry.lastModifiedTime,
        config: parsed.data,
        status: collection.status,
        collectedCount: collection.collectedCount,
      },
    ];
  });
