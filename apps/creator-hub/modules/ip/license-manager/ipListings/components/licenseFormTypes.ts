import { DauBucket } from '@rbx/client-content-licensing-api/v1';

export enum MonitorType {
  MonitorOnly = 'monitor',
  MonitorAndRevshare = 'monitor-revshare',
}

/**
 * Internal representation of the minimum DAU.
 * API only has two values + undefined, which is not convenient for the frontend
 *
 * TS seemed happier with an object if we wanted to use the the API enum values in it.
 */
export const MinimumDAU = {
  NoRequirement: DauBucket.None,
  Small: DauBucket.Small,
  Large: DauBucket.Large,
};

export type MinimumDAUValue = (typeof MinimumDAU)[keyof typeof MinimumDAU];

export const LICENSE_CATEGORY = {
  FullGame: 'FullGame',
  Collab: 'Collab',
} as const;

export type LicenseCategory = (typeof LICENSE_CATEGORY)[keyof typeof LICENSE_CATEGORY];
