import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import type { AgreementActivityResponse } from '@rbx/client-content-licensing-api/v1';
import { AgreementTransition, RevenueTargetType } from '@rbx/client-content-licensing-api/v1';
import {
  resolveSalesAvenueProductForDisplay,
  SalesAvenueProductType,
} from '@modules/licenses/utils/salesAvenue';
import { getCollectibleMatchPresentation } from '../components/collectibleMatchPresentation';
import {
  parseRegisteredRevenueTargetNotes,
  type RegisteredRevenueTargetDisplayType,
  type RegisteredRevenueTargetReference,
} from '../utils/agreementActivity';
import useCollectibleMatchItemDetails from './useCollectibleMatchItemDetails';

const REGISTERED_REVENUE_TARGET_DETAILS_QUERY_KEY = 'registeredRevenueTargetActivityDetails';
const REGISTERED_REVENUE_TARGET_DETAILS_STALE_TIME_MS = 5 * 60 * 1000;

export interface RegisteredRevenueTargetActivityDetails {
  displayType: RegisteredRevenueTargetDisplayType;
  name: string;
}

export const getRegisteredRevenueTargetReferenceKey = ({
  revenueTargetType,
  revenueTargetId,
}: RegisteredRevenueTargetReference): string => `${revenueTargetType}:${revenueTargetId}`;

const getSalesAvenueProductType = (revenueTargetType: RevenueTargetType): SalesAvenueProductType =>
  revenueTargetType === RevenueTargetType.GamePass
    ? SalesAvenueProductType.GamePass
    : SalesAvenueProductType.DeveloperProduct;

const useRegisteredRevenueTargetActivityDetails = (
  activityLog: AgreementActivityResponse[],
): Readonly<Record<string, RegisteredRevenueTargetActivityDetails>> => {
  const references = useMemo(() => {
    const referencesByKey = new Map<string, RegisteredRevenueTargetReference>();
    activityLog.forEach((activity) => {
      if (activity.transition !== AgreementTransition.RegisterRevenueTarget) {
        return;
      }
      const reference = parseRegisteredRevenueTargetNotes(activity.notes);
      if (reference) {
        referencesByKey.set(getRegisteredRevenueTargetReferenceKey(reference), reference);
      }
    });
    return [...referencesByKey.values()];
  }, [activityLog]);

  const collectibleIds = useMemo(
    () =>
      references.flatMap(({ revenueTargetId, revenueTargetType }) =>
        revenueTargetType === RevenueTargetType.Collectible ? [revenueTargetId] : [],
      ),
    [references],
  );
  const collectibleDetailsQuery = useCollectibleMatchItemDetails(collectibleIds);

  const salesAvenueReferences = useMemo(
    () =>
      references.flatMap((reference) => {
        const productId = Number(reference.revenueTargetId);
        return (reference.revenueTargetType === RevenueTargetType.DeveloperProduct ||
          reference.revenueTargetType === RevenueTargetType.GamePass) &&
          Number.isFinite(productId) &&
          productId > 0
          ? [reference]
          : [];
      }),
    [references],
  );
  const salesAvenueDetails = useQueries({
    queries: salesAvenueReferences.map((reference) => {
      const productId = Number(reference.revenueTargetId);
      return {
        queryKey: [
          REGISTERED_REVENUE_TARGET_DETAILS_QUERY_KEY,
          reference.revenueTargetType,
          reference.revenueTargetId,
        ],
        queryFn: () =>
          resolveSalesAvenueProductForDisplay(
            productId,
            getSalesAvenueProductType(reference.revenueTargetType),
          ),
        staleTime: REGISTERED_REVENUE_TARGET_DETAILS_STALE_TIME_MS,
      };
    }),
    combine: (queries) => queries.map(({ data }) => data),
  });

  return useMemo(() => {
    const resolvedDetails: Record<string, RegisteredRevenueTargetActivityDetails> = {};

    collectibleIds.forEach((collectibleId) => {
      const details = collectibleDetailsQuery.data?.[collectibleId];
      if (!details) {
        return;
      }
      const presentation = getCollectibleMatchPresentation(details);
      if (!presentation.name) {
        return;
      }
      resolvedDetails[
        getRegisteredRevenueTargetReferenceKey({
          revenueTargetType: RevenueTargetType.Collectible,
          revenueTargetId: collectibleId,
        })
      ] = {
        displayType: presentation.isBundle ? 'bundle' : 'avatarItem',
        name: presentation.name,
      };
    });

    salesAvenueReferences.forEach((reference, index) => {
      const target = salesAvenueDetails[index];
      if (!target?.name) {
        return;
      }
      resolvedDetails[getRegisteredRevenueTargetReferenceKey(reference)] = {
        displayType:
          reference.revenueTargetType === RevenueTargetType.GamePass
            ? 'gamePass'
            : 'developerProduct',
        name: target.name,
      };
    });

    return resolvedDetails;
  }, [collectibleDetailsQuery.data, collectibleIds, salesAvenueDetails, salesAvenueReferences]);
};

export default useRegisteredRevenueTargetActivityDetails;
