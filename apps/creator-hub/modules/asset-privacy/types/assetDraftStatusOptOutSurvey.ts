/** Checkbox order for the Asset Draft Status opt-out survey; the same for user and group accounts. */
export const ASSET_DRAFT_STATUS_OPT_OUT_SURVEY_REASON_IDS = [
  'publishingGamesTooMuchFriction',
  'publishTimeTooLong',
  'sharingAssetsTooMuchFriction',
  'creatorStoreDistributionTooMuchFriction',
  'multipleGamesUsageTooMuchFriction',
] as const;

export type AssetDraftStatusOptOutReasonId =
  (typeof ASSET_DRAFT_STATUS_OPT_OUT_SURVEY_REASON_IDS)[number];

export type AssetDraftStatusOptOutSurveyPayload = {
  reasonIds: AssetDraftStatusOptOutReasonId[];
  additionalFeedback: string;
};
