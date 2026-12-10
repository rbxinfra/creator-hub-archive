import type { ViolationStateEnum } from '@rbx/client-moderation-appeal-service/v1';
import moderationAppealServiceClient from '@modules/clients/moderationAppealService';

/** The fields the Removed tab reads from a moderation-appeal-service violation. */
export type MomentViolation = {
  uid: string;
  /** `abuse_type_keys` values: `Feature.NotApproved` translation keys such as `Label.AbuseType.Spam`. */
  abuseTypeLabelKeys: string[];
  /**
   * ISO upload timestamp: the violation's `create_time`, or the `Label.UploadTime` evidence element
   * when `create_time` is missing. Moments post violations are created seconds after the upload.
   */
  uploadedAt?: string;
  /** Text of the `Label.MomentDescription` evidence element: the moment's caption. */
  description?: string;
  /** The violation `state`, such as `VIOLATION_STATE_APPEAL_ACTIVE`, when it is a known value. */
  state?: ViolationStateEnum;
};

const UPLOAD_TIME_EVIDENCE_LABEL_KEY = 'Label.UploadTime';
const MOMENT_DESCRIPTION_EVIDENCE_LABEL_KEY = 'Label.MomentDescription';
/** `evidence.display_meta` keys that mark a violation's content as a Moments post. */
const POST_EVIDENCE_CAPITALIZED_KEY = 'Label.Type.Post';
const POST_EVIDENCE_LOWERCASE_KEY = 'Label.TypeLower.Post';

const VIOLATION_STATES: ReadonlySet<string> = new Set<ViolationStateEnum>([
  'VIOLATION_STATE_UNSPECIFIED',
  'VIOLATION_STATE_INITIATED',
  'VIOLATION_STATE_APPEAL_ACTIVE',
  'VIOLATION_STATE_APPEAL_ACCEPTED',
  'VIOLATION_STATE_APPEAL_DENIED',
  'VIOLATION_STATE_EDUCATIONAL_PASS',
  'VIOLATION_STATE_INACTIVE',
]);

const isViolationState = (value: string): value is ViolationStateEnum =>
  VIOLATION_STATES.has(value);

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

/** Reads `create_time` as an ISO timestamp, or undefined when it is missing or not a date. */
const parseCreateTime = (json: Record<string, unknown>): string | undefined => {
  const createTime = readString(json, 'create_time', 'createTime');
  if (createTime == null) {
    return undefined;
  }

  const time = new Date(createTime).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
};

/** Reads the `text` of the `Label.MomentDescription` evidence element. */
const parseDescription = (json: Record<string, unknown>): string | undefined => {
  const elements = readRecord(json, 'evidence')?.elements;
  if (!Array.isArray(elements)) {
    return undefined;
  }

  for (const element of elements) {
    if (isRecord(element) && element.labelKey === MOMENT_DESCRIPTION_EVIDENCE_LABEL_KEY) {
      const text = readString(element, 'text')?.trim() ?? '';
      return text.length > 0 ? text : undefined;
    }
  }

  return undefined;
};

/**
 * Whether a violation is for a Moments post, read from `evidence.display_meta`.
 *
 * The list is account-wide, and the Removed tab only lists Moments posts. The response has no
 * content type for these (`content` is absent and `display_meta.icon` is a generic `image`), so the
 * display label keys are the available signal.
 */
export const isMomentsPostViolation = (json: unknown): boolean => {
  if (!isRecord(json)) {
    return false;
  }

  const evidence = readRecord(json, 'evidence') ?? {};
  const meta = readRecord(evidence, 'display_meta', 'displayMeta');
  if (meta == null) {
    return false;
  }

  return (
    readString(meta, 'capitalized_key', 'capitalizedKey') === POST_EVIDENCE_CAPITALIZED_KEY ||
    readString(meta, 'lowercase_key', 'lowercaseKey') === POST_EVIDENCE_LOWERCASE_KEY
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

  const uploadedAt = parseCreateTime(json) ?? parseUploadedAt(json);
  const description = parseDescription(json);
  const rawState = readString(json, 'state');
  const state = rawState != null && isViolationState(rawState) ? rawState : undefined;

  return {
    uid,
    abuseTypeLabelKeys: parseAbuseTypeLabelKeys(json),
    ...(uploadedAt != null ? { uploadedAt } : {}),
    ...(description != null ? { description } : {}),
    ...(state != null ? { state } : {}),
  };
};

/** The service caps `page_size` at 10. */
const LIST_VIOLATIONS_PAGE_SIZE = 10;
/** Bounds the page walk so a misbehaving `next_page_token` cannot loop forever. */
const LIST_VIOLATIONS_MAX_PAGES = 20;

/**
 * Lists the user's Moments post violations via `GET /v1/users/{user_id}/violations` (v1 is the only
 * version with a list route). The service list is account-wide, so violations for anything other than a Moments post are dropped.
 */
export const listUserViolations = async (userId: number): Promise<MomentViolation[]> => {
  const violations: MomentViolation[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < LIST_VIOLATIONS_MAX_PAGES; page += 1) {
    // Pages must be fetched in order: each request needs the previous page's token.
    const response = await moderationAppealServiceClient.listViolationsRaw({
      userId: String(userId),
      pageSize: LIST_VIOLATIONS_PAGE_SIZE,
      pageToken,
    });
    const json: unknown = await response.raw.json();
    if (!isRecord(json)) {
      break;
    }

    const pageViolations = Array.isArray(json.violations) ? json.violations : [];
    for (const entry of pageViolations) {
      if (!isMomentsPostViolation(entry)) {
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
