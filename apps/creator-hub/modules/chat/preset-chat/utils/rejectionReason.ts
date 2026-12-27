import type { TTranslationKey } from '@rbx/intl';
import type { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { PresetRejectionReason } from '../types';

// Copy for each preset-chat violation code. Codes not listed here fall back to Not allowed.
const REJECTION_REASON_TRANSLATION_KEYS: Record<
  PresetRejectionReason,
  TTranslationKey<typeof TranslationNamespace.PresetChat>
> = {
  UNCLEAR: 'ErrorCode.Unclear',
  CONVERSATION: 'ErrorCode.Conversational',
  GREETING: 'ErrorCode.Conversational',
  INVITES_REPLY: 'ErrorCode.Conversational',
  TOWARD_PLAYERS: 'ErrorCode.Hostile',
  PERSONAL_INFO: 'ErrorCode.Personal',
  SAFETY_OR_CHEATS: 'ErrorCode.Cheats',
  CHAT_WORKAROUND: 'ErrorCode.Cheats',
  PART_OF_SET: 'ErrorCode.RuleBypass',
  LANGUAGE: 'ErrorCode.NotEnglish',
  ROBUX_OR_DONATIONS: 'ErrorCode.GiftRequest',
  OFF_PLATFORM: 'ErrorCode.OffPlatform',
  NOT_ALLOWED: 'ErrorCode.NotAllowed',
};

const isRejectionReason = (value: string): value is PresetRejectionReason =>
  Object.hasOwn(REJECTION_REASON_TRANSLATION_KEYS, value);

const FALLBACK_REJECTION_REASON: PresetRejectionReason = 'NOT_ALLOWED';

// The API sends the violation as a free string. No violation means no reason to show.
export const parseRejectionReason = (
  violation: string | null | undefined,
): PresetRejectionReason | undefined => {
  if (!violation) {
    return undefined;
  }
  return isRejectionReason(violation) ? violation : FALLBACK_REJECTION_REASON;
};

export const getRejectionReasonTranslationKey = (
  reason: PresetRejectionReason,
): TTranslationKey<typeof TranslationNamespace.PresetChat> =>
  REJECTION_REASON_TRANSLATION_KEYS[reason];

// Copy that isn't released in this environment translates to an empty string. If either the
// reason or the label with the reason is missing, fall back to a plain Not approved.
export const chooseNotApprovedLabel = (
  notApprovedLabel: string,
  reasonLabel: string,
  notApprovedWithReasonLabel: string,
): string =>
  reasonLabel && notApprovedWithReasonLabel ? notApprovedWithReasonLabel : notApprovedLabel;
