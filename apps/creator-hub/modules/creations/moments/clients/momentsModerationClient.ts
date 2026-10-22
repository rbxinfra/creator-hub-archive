import moderationAppealServiceClient from '@modules/clients/moderationAppealService';

/** The fields the Moderated tab reads from a moderation-appeal-service violation. */
export type MomentViolation = {
  uid: string;
  /** `abuse_type_keys` values: `Feature.NotApproved` translation keys such as `Label.AbuseType.Spam`. */
  abuseTypeLabelKeys: string[];
  /** ISO timestamp of the `Label.UploadTime` evidence element, when present. */
  uploadedAt?: string;
};

const UPLOAD_TIME_EVIDENCE_LABEL_KEY = 'Label.UploadTime';
/** `evidence.display_meta` keys that mark a violation's content as a video. */
const VIDEO_EVIDENCE_CAPITALIZED_KEY = 'Label.Type.Video';
const VIDEO_EVIDENCE_LOWERCASE_KEY = 'Label.TypeLower.Video';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readString = (record: Record<string, unknown>, ...keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value !== '') {
      return value;
    }
  }
  return undefined;
};

const readRecord = (
  record: Record<string, unknown>,
  ...keys: string[]
): Record<string, unknown> | undefined => {
  for (const key of keys) {
    const value = record[key];
    if (isRecord(value)) {
      return value;
    }
  }
  return undefined;
};

const parseAbuseTypeLabelKeys = (json: Record<string, unknown>): string[] => {
  const abuseTypeKeys = readRecord(json, 'abuse_type_keys', 'abuseTypeKeys') ?? {};
  return Object.values(abuseTypeKeys).filter(
    (labelKey): labelKey is string => typeof labelKey === 'string' && labelKey !== '',
  );
};

/** Reads the `Label.UploadTime` evidence element's `unix` seconds as an ISO timestamp. */
const parseUploadedAt = (json: Record<string, unknown>): string | undefined => {
  const elements = readRecord(json, 'evidence')?.elements;
  if (!Array.isArray(elements)) {
    return undefined;
  }

  for (const element of elements) {
    if (
      isRecord(element) &&
      element.labelKey === UPLOAD_TIME_EVIDENCE_LABEL_KEY &&
      typeof element.unix === 'number' &&
      Number.isFinite(element.unix) &&
      element.unix > 0
    ) {
      return new Date(element.unix * 1000).toISOString();
    }
  }

  return undefined;
};

/**
 * Whether a violation's evidence is a video, read from `evidence.display_meta`.
 *
 * The list is account-wide, and the Moderated tab only lists video violations. The response has no
 * content type for these (`content` is absent and `display_meta.icon` reads `ASSET_TYPE_IMAGE` even
 * for videos), so the display label keys are the available signal.
 */
export const isVideoViolation = (json: unknown): boolean => {
  if (!isRecord(json)) {
    return false;
  }

  const evidence = readRecord(json, 'evidence') ?? {};
  const meta = readRecord(evidence, 'display_meta', 'displayMeta');
  if (meta == null) {
    return false;
  }

  return (
    readString(meta, 'capitalized_key', 'capitalizedKey') === VIDEO_EVIDENCE_CAPITALIZED_KEY ||
    readString(meta, 'lowercase_key', 'lowercaseKey') === VIDEO_EVIDENCE_LOWERCASE_KEY
  );
};

/**
 * Reads a violation from raw JSON instead of the generated `ViolationFromJSON`.
 *
 * The generated parser throws whenever a required array such as `appeals` is absent, and the
 * service omits empty repeated fields (and returns `{}` for a user with no violations). It also
 * only reads snake_case, so both spellings are accepted here.
 */
export const normalizeMomentViolation = (json: unknown): MomentViolation | null => {
  if (!isRecord(json)) {
    return null;
  }

  const uid = readString(json, 'uid');
  if (uid == null) {
    return null;
  }

  const uploadedAt = parseUploadedAt(json);

  return {
    uid,
    abuseTypeLabelKeys: parseAbuseTypeLabelKeys(json),
    ...(uploadedAt != null ? { uploadedAt } : {}),
  };
};

/** The service caps `page_size` at 10. */
const LIST_VIOLATIONS_PAGE_SIZE = 10;
/** Bounds the page walk so a misbehaving `next_page_token` cannot loop forever. */
const LIST_VIOLATIONS_MAX_PAGES = 20;

/**
 * Lists the user's video violations via `GET /v1/users/{user_id}/violations` (v1 is the only
 * version with a list route). The service list is account-wide, so non-video violations are dropped.
 */
export const listUserViolations = async (userId: number): Promise<MomentViolation[]> => {
  const violations: MomentViolation[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < LIST_VIOLATIONS_MAX_PAGES; page += 1) {
    // Pages must be fetched in order: each request needs the previous page's token.
    // oxlint-disable-next-line no-await-in-loop
    const response = await moderationAppealServiceClient.listViolationsRaw({
      userId: String(userId),
      pageSize: LIST_VIOLATIONS_PAGE_SIZE,
      pageToken,
    });
    // oxlint-disable-next-line no-await-in-loop
    const json: unknown = await response.raw.json();
    if (!isRecord(json)) {
      break;
    }

    const pageViolations = Array.isArray(json.violations) ? json.violations : [];
    for (const entry of pageViolations) {
      if (!isVideoViolation(entry)) {
        continue;
      }

      const violation = normalizeMomentViolation(entry);
      if (violation != null) {
        violations.push(violation);
      }
    }

    pageToken = readString(json, 'next_page_token', 'nextPageToken');
    if (pageToken == null) {
      break;
    }
  }

  return violations;
};
