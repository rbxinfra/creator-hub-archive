import type { AgreementCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import {
  type UnifiedMatchesSelectionItem,
  UnifiedMatchesSelectionThumbnailType,
} from '../selection/types';

const mapUniverseCandidateToSelectionItem = (
  candidate: AgreementCandidateResponse,
  displayName: string,
  creatorDisplayName?: string,
  rootPlaceId?: number,
): UnifiedMatchesSelectionItem | undefined => {
  if (!candidate.id) {
    return undefined;
  }
  const thumbnailTargetId = Number(candidate.candidateId);

  return {
    id: candidate.id,
    displayName,
    ...(creatorDisplayName ? { creatorDisplayName } : {}),
    ...(Number.isFinite(thumbnailTargetId) ? { thumbnailTargetId } : {}),
    thumbnailType: UnifiedMatchesSelectionThumbnailType.GameIcon,
    ...(Number.isSafeInteger(rootPlaceId) && (rootPlaceId ?? 0) > 0 ? { rootPlaceId } : {}),
    ipFamilyId: candidate.ipFamilyId ?? undefined,
    isLicensingEligible: !candidate.agreementId,
    isEnforcementEligible: Number.isSafeInteger(rootPlaceId) && (rootPlaceId ?? 0) > 0,
  };
};

export default mapUniverseCandidateToSelectionItem;
