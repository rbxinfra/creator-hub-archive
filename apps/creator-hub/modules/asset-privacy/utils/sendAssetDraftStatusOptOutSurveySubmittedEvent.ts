import CreatorDashboardContext from '@modules/eventStream/enum/CreatorDashboardContext';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import type { TrackerClient } from '@modules/eventStream/tracker';
import type { AssetDraftStatusOptOutSurveyPayload } from '../types/assetDraftStatusOptOutSurvey';

/** Maps survey selections to AssetDraftStatusOptOutSurveySubmitted proto fields (optional bools). */
export function buildAssetDraftStatusOptOutSurveySubmittedParameters(
  payload: AssetDraftStatusOptOutSurveyPayload,
  creatorType: 'user' | 'group',
): Record<string, string> {
  const selected = new Set(payload.reasonIds);
  const params: Record<string, string> = {
    ingest_timestamp_milliseconds: String(Date.now()),
    creator_type: creatorType,
  };

  if (selected.has('publishingGamesTooMuchFriction')) {
    params.reason_publishing_games_too_much_friction = 'true';
  }
  if (selected.has('publishTimeTooLong')) {
    params.reason_publish_time_too_long = 'true';
  }
  if (selected.has('sharingAssetsTooMuchFriction')) {
    params.reason_sharing_assets_too_much_friction = 'true';
  }
  if (selected.has('creatorStoreDistributionTooMuchFriction')) {
    params.reason_creator_store_distribution_too_much_friction = 'true';
  }
  if (selected.has('multipleGamesUsageTooMuchFriction')) {
    params.reason_multiple_games_usage_too_much_friction = 'true';
  }

  const freeform = payload.additionalFeedback.trim();
  if (freeform.length > 0) {
    params.freeform_text = freeform;
  }

  return params;
}

function hasSurveySubmissionContent(payload: AssetDraftStatusOptOutSurveyPayload): boolean {
  return payload.reasonIds.length > 0 || payload.additionalFeedback.trim().length > 0;
}

/** Sends AssetDraftStatusOptOutSurveySubmitted via EventStream. UnifiedLogger double-write is skipped (see `tracker.ts`). */
export function sendAssetDraftStatusOptOutSurveySubmittedEvent(options: {
  trackerClient: Pick<TrackerClient, 'sendEvent'>;
  creatorType: 'user' | 'group';
  payload: AssetDraftStatusOptOutSurveyPayload;
}): void {
  if (!hasSurveySubmissionContent(options.payload)) {
    return;
  }

  const additionalProperties = buildAssetDraftStatusOptOutSurveySubmittedParameters(
    options.payload,
    options.creatorType,
  );
  const eventPayload = {
    eventType: CreatorDashboardEventType.AssetDraftStatusOptOutSurveySubmitted,
    context: CreatorDashboardContext.Click,
    additionalProperties,
  };
  options.trackerClient.sendEvent(eventPayload);
}
