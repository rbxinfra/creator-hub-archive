import { captureException } from '@sentry/nextjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LicensesCreateLicenseRequest } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { LICENSES_QUERY_KEY } from '../../queryKeys';
import type { LicenseOfferingDraft } from '../licenseOfferingsTypes';
import { buildCreateLicenseRequests } from '../utils/buildCreateLicenseRequests';

export type CreateLicenseOfferingParams = {
  draft: LicenseOfferingDraft;
  listingId: string;
};

/** Creates the licenses one at a time so a failure stops the remaining requests. */
const createLicenses = async (accountId: string, requests: LicensesCreateLicenseRequest[]) => {
  const createdLicenses = [];
  for (const request of requests) {
    createdLicenses.push(await contentLicensingClient.createLicense(accountId, request));
  }
  return createdLicenses;
};

export const useCreateLicenseOfferingMutation = () => {
  const queryClient = useQueryClient();
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  return useMutation({
    mutationFn: async ({ draft, listingId }: CreateLicenseOfferingParams) => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }
      const requests = buildCreateLicenseRequests(draft, listingId);
      return createLicenses(accountId, requests);
    },
    onSuccess: () => {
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
