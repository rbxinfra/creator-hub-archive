import type { AgreementCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import {
  type UnifiedMatchesSelectionItem,
  UnifiedMatchesSelectionThumbnailType,
} from '../selection/types';

const mapUniverseCandidateToSelectionItem = (
  candidate: AgreementCandidateResponse,
  displayName: string,
  creatorDisplayName?: string,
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
    ipFamilyId: candidate.ipFamilyId ?? undefined,
    isLicensingEligible: !candidate.agreementId,
    // TODO - MUS-2849 - aquach - Map Games enforcement eligibility.
    isEnforcementEligible: false,
  };
};

export default mapUniverseCandidateToSelectionItem;
