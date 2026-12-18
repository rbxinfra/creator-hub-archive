import { useRef } from 'react';
import { captureException } from '@sentry/nextjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  LicenseType,
  LicensesCreateLicenseRequest,
} from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { LICENSES_QUERY_KEY } from '../../queryKeys';
import type { LicenseOfferingDraft } from '../licenseOfferingsTypes';
import { buildCreateLicenseRequests } from '../utils/buildCreateLicenseRequests';

export type CreateLicenseOfferingParams = {
  draft: LicenseOfferingDraft;
  listingId: string;
};

/**
 * Creates the licenses one at a time so a failure stops the remaining requests.
 * License types in `createdLicenseTypes` already succeeded in an earlier attempt, so they are skipped.
 */
const createLicenses = async (
  accountId: string,
  requests: LicensesCreateLicenseRequest[],
  createdLicenseTypes: Set<LicenseType | undefined>,
) => {
  for (const request of requests) {
    if (createdLicenseTypes.has(request.licenseType)) {
      continue;
    }
    await contentLicensingClient.createLicense(accountId, request);
    createdLicenseTypes.add(request.licenseType);
  }
};

export const useCreateLicenseOfferingMutation = () => {
  const queryClient = useQueryClient();
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;
  const createdLicenseTypes = useRef(new Set<LicenseType | undefined>());

  return useMutation({
    mutationFn: async ({ draft, listingId }: CreateLicenseOfferingParams) => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }
      const requests = buildCreateLicenseRequests(draft, listingId);
      await createLicenses(accountId, requests, createdLicenseTypes.current);
      createdLicenseTypes.current.clear();
    },
    // Runs on failure too, since a partial create may have already added licenses to the list.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: LICENSES_QUERY_KEY });
    },
    onError: (error) => {
      captureException(error, {
        tags: { module: 'license-offerings', operation: 'createLicenseOffering' },
        extra: { accountId },
      });
    },
  });
};
