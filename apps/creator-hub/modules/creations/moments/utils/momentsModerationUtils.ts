import type { TTranslationKey } from '@rbx/intl';
import type { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { MomentViolation } from '../clients/momentsModerationClient';
import type { ServerMomentCreation } from '../types/MomentCreation';
import { MomentCreationStatus } from '../types/MomentCreation';

const UNKNOWN_MODIFIED_AT = new Date(0).toISOString();

const ABUSE_TYPE_LABEL_KEY_PREFIX = 'Label.AbuseType.';

/** A `Feature.NotApproved` abuse-type label key, such as `Label.AbuseType.Swearing`. */
export type AbuseTypeLabelKey = Extract<
  TTranslationKey<typeof TranslationNamespace.NotApproved>,
  `${typeof ABUSE_TYPE_LABEL_KEY_PREFIX}${string}`
>;

/** Shown when a violation has no recognizable abuse-type label key. */
export const FALLBACK_ABUSE_TYPE_LABEL_KEY: AbuseTypeLabelKey = 'Label.AbuseType.Other';

/**
 * Narrows a moderation-appeal-service `abuse_type_keys` value to a `Feature.NotApproved`
 * abuse-type key by its prefix. Values outside that family render the fallback instead.
 */
export const isAbuseTypeLabelKey = (labelKey: string): labelKey is AbuseTypeLabelKey =>
  labelKey.startsWith(ABUSE_TYPE_LABEL_KEY_PREFIX);

/**
 * Builds a Moderated tab row for a listed violation, keyed by its `uid`.
 *
 * A violation carries no experience, so the experience name is empty. The description is the
 * moment's caption from the `Label.MomentDescription` evidence, when present. The `uid` is stored
 * as `momentId` only because that is the row key; it is never sent to content-captures.
 */
export const parseViolationToModeratedCreation = (
  violation: MomentViolation,
): ServerMomentCreation => ({
  momentId: violation.uid,
  description: violation.description ?? '',
  experienceName: '',
  modifiedAt: violation.uploadedAt ?? UNKNOWN_MODIFIED_AT,
  status: MomentCreationStatus.MODERATED,
  moderation: {
    violationUid: violation.uid,
    abuseTypeLabelKeys: violation.abuseTypeLabelKeys,
    ...(violation.uploadedAt != null ? { uploadedAt: violation.uploadedAt } : {}),
  },
});

/**
 * Builds the report and appeals portal link for one violation, for example
 * `https://www.roblox.com/report-appeals#/v/{uid}`. Returns null when the portal URL is unavailable
 * for the environment (`reportAppealsUrl` is empty on Luobu).
 */
export const getViolationDetailsUrl = (
  reportAppealsUrl: string,
  violationUid: string,
): string | null =>
  reportAppealsUrl ? `${reportAppealsUrl}#/v/${encodeURIComponent(violationUid)}` : null;
