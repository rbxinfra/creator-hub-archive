import type Match from '../../rights/components/matches/Match';

export const MAX_ENFORCEMENT_SELECTIONS = 250;
export const MAX_LICENSING_SELECTIONS = 10;

export enum UnifiedMatchesSelectionThumbnailType {
  Asset = 'asset',
  Bundle = 'bundle',
  GameIcon = 'game-icon',
}

export interface UnifiedMatchesLicensingTarget {
  contentId: number;
  contentType: 'asset' | 'bundle';
  sourceReference?: string;
}

export interface UnifiedMatchesSelectionItem {
  id: string;
  displayName: string;
  creatorDisplayName?: string;
  thumbnailTargetId?: number;
  thumbnailType?: UnifiedMatchesSelectionThumbnailType;
  rootPlaceId?: number;
  ipFamilyId?: string;
  licensingTarget?: UnifiedMatchesLicensingTarget;
  enforcementMatch?: Match;
  isLicensingEligible: boolean;
  isEnforcementEligible: boolean;
}

export enum UnifiedMatchesActionDisabledReason {
  NoSelection = 'no-selection',
  SelectionLimitExceeded = 'selection-limit-exceeded',
  ContainsIneligibleItems = 'contains-ineligible-items',
  MissingIpFamily = 'missing-ip-family',
  MixedIpFamilies = 'mixed-ip-families',
}

export interface UnifiedMatchesActionAvailability {
  isAvailable: boolean;
  disabledReason?: UnifiedMatchesActionDisabledReason;
}

export enum UnifiedMatchesOfferResultStatus {
  Succeeded = 'SUCCEEDED',
  RetryableFailed = 'RETRYABLE_FAILED',
  TerminalFailed = 'TERMINAL_FAILED',
  Indeterminate = 'INDETERMINATE',
  NotAttempted = 'NOT_ATTEMPTED',
}

export interface UnifiedMatchesOfferResult {
  selection: UnifiedMatchesSelectionItem;
  status: UnifiedMatchesOfferResultStatus;
  agreementId?: string;
  errorCode?: string;
  isRetryable: boolean;
}
