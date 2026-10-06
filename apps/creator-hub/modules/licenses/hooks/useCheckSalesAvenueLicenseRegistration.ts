import { useMutation } from '@tanstack/react-query';
import type { CreatorType } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import {
  getOccupyingCollaborationLicenseName,
  getSalesAvenueRevenueTargetType,
  type SalesAvenueProductType,
} from '../utils/salesAvenue';

export interface CheckSalesAvenueLicenseRegistrationParams {
  creatorType: CreatorType;
  creatorId: string;
  universeId: number;
  productType: SalesAvenueProductType;
  productId: number;
}

/**
 * Looks up whether a game pass or developer product is already registered on a
 * non-terminated agreement for the applying creator. Returns the occupying
 * license name when registered, or null when the item is free to add.
 */
export default function useCheckSalesAvenueLicenseRegistration() {
  return useMutation({
    mutationFn: async ({
      creatorType,
      creatorId,
      universeId,
      productType,
      productId,
    }: CheckSalesAvenueLicenseRegistrationParams): Promise<string | null> => {
      const response = await contentLicensingClient.batchGetAgreementsByRevenueTargetsForCreator(
        creatorType,
        creatorId,
        [
          {
            revenueTargetType: getSalesAvenueRevenueTargetType(productType),
            revenueTargetId: String(productId),
            universeId,
          },
        ],
      );

      return getOccupyingCollaborationLicenseName(response.results?.[0]?.agreements);
    },
  });
}
