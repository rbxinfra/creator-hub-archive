import { captureException } from '@sentry/nextjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LicenseType } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import {
  buildApplyToLicenseTargets,
  type ApplyToLicenseCreator,
} from '../utils/buildApplyToLicenseTargets';
import {
  buildApplyToLicenseRevenueTargets,
  type CollaborationSalesAvenues,
} from '../utils/salesAvenue';

/**
 * The date range picker stores each selected day as local calendar midnight.
 * Apply-to-license expects those calendar days on the UTC clock: start at 00:00:00.000Z
 * and end at 23:59:59.999Z of the picker's year/month/day.
 * ip-licensing-service requires the start instant to be at least UTC midnight today plus
 * the lead-day minimum, so a local midnight east of UTC lands on the previous UTC day
 * and is rejected.
 */
export function toStartOfSelectedCalendarDayUtc(startDate: Date): Date {
  return new Date(Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()));
}

/** Inclusive end of the picker's calendar day on the UTC clock (23:59:59.999Z). */
export function toEndOfSelectedCalendarDayUtc(endDate: Date): Date {
  return new Date(
    Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999),
  );
}

const getLicenseKey = (licenseId: string) => ['contentLicensingApiClient/getLicense', licenseId];

export interface ApplyToPublicLicenseParams {
  universeId?: number;
  applyCreator?: ApplyToLicenseCreator;
  pitch: string;
  dateRange: { startDate: Date | null; endDate: Date | null } | undefined;
  collaborationSalesAvenues?: CollaborationSalesAvenues;
  pitchImageAssetIds?: number[];
}

const useApplyToPublicLicenseMutation = (
  licenseId: string,
  enableMonetization: boolean,
  enableCollaborationLicensing: boolean,
  licenseType?: LicenseType,
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      universeId,
      applyCreator,
      pitch,
      dateRange,
      collaborationSalesAvenues,
      pitchImageAssetIds,
    }: ApplyToPublicLicenseParams) => {
      const startDate = dateRange?.startDate
        ? toStartOfSelectedCalendarDayUtc(dateRange.startDate)
        : null;
      const endDate = dateRange?.endDate ? toEndOfSelectedCalendarDayUtc(dateRange.endDate) : null;
      const targets = buildApplyToLicenseTargets({
        licenseType,
        universeId,
        applyCreator,
      });
      const revenueTargets = buildApplyToLicenseRevenueTargets({
        enableCollaborationLicensing,
        licenseType,
        universeId,
        collaborationSalesAvenues,
      });

      return contentLicensingClient.applyToLicense(
        licenseId,
        enableMonetization,
        pitch,
        startDate,
        endDate,
        targets,
        revenueTargets,
        pitchImageAssetIds,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getLicenseKey(licenseId) });
    },
    onError: (error, params) => {
      captureException(error, {
        tags: { module: 'licenses', operation: 'applyToPublicLicense' },
        extra: {
          licenseId,
          universeId: params.universeId,
          applyCreator: params.applyCreator,
          enableMonetization,
        },
      });
    },
  });
};

export default useApplyToPublicLicenseMutation;
