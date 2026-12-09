import { useMutation } from '@tanstack/react-query';
import type { ClaimContent, ClaimItem } from '@rbx/client-rights/v1';
import {
  ClaimClaimTypeEnum,
  ClaimItemSourceEnum,
  ClaimItemStatusEnum,
} from '@rbx/client-rights/v1';
import rightsClient from '@modules/clients/rights';
import buildClaimContent from '../helpers/buildClaimContent';
import type { TakedownRequest } from '../types/types';
import { createDocumentsFromMap } from './document';

const DefaultId = '00000000-0000-0000-0000-000000000000';

export type CreateClaimItemsData = {
  accountId: string;
  userId: string;
  snapshotId?: string;
  // TODO [CDS-1449]: Set to mandatory once the claim creation flow is updated to support trademarks [williamwu]
  claimType?: ClaimClaimTypeEnum;
  description: string;
  takedownRequests: TakedownRequest[];
};

const createHandler = async (data: CreateClaimItemsData) => {
  const documents = new Map<string, File>();
  data.takedownRequests.forEach((request) => {
    request.supportingFiles.forEach((file) => {
      if (!file.file || documents.has(file.key)) {
        return;
      }
      documents.set(file.key, file.file);
    });
  });
  const docKeysToIds: Map<string, string> = await createDocumentsFromMap(documents);
  const claimItems: Array<ClaimItem> = await Promise.all(
    data.takedownRequests.map(async (request) => {
      // Create documents
      const fileKeys = request.supportingFiles
        .filter((file) => file.file !== undefined)
        .map((file) => file.key);
      const documentIds: Array<string> = fileKeys
        .map((key) => docKeysToIds.get(key))
        .filter((docId) => docId !== undefined);
      // Create claim content
      // An original from outside Roblox isn't a Roblox asset, so a version in its link isn't an asset version.
      const originalContent: ClaimContent | null = request.myContent
        ? buildClaimContent(request.myContent, DefaultId, {
            includeAssetVersion: request.creationSource === ClaimItemSourceEnum.OnRoblox,
          })
        : null;
      const infringingContent = buildClaimContent(request.infringingContent, DefaultId);

      return {
        source: request.creationSource,
        claimId: DefaultId,
        contents: [infringingContent],
        originalDocumentIds: documentIds,
        notes: request.description,
        status: ClaimItemStatusEnum.Pending,
        discoveredFrom: request.discoveredFrom,
        ...(originalContent && { content: originalContent }),
      };
    }),
  );
  return rightsClient.createClaim(
    data.accountId,
    data.userId,
    data.description,
    [],
    claimItems,
    data.snapshotId,
    data.claimType ?? ClaimClaimTypeEnum.Copyright,
  );
};

export default function useCreateClaim() {
  const mutation = useMutation({
    mutationFn: createHandler,
  });

  return mutation;
}
