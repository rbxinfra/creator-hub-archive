/**
 * Attribution: the 100 bits a chart embeds so a screenshot can be traced back to
 * the surface, resource, day and query it came from.
 *
 * Creator Hub packs these bits in the browser and Analytics IT unpacks them from
 * the decoded screenshot. There is no server step and no signature: the bits are
 * plain, so anyone with the decoder can read them. The owning team is not
 * stored; the decoder looks it up from the metric (`resolveMetricOwnerTeamId`).
 *
 * Layout (most-significant first). The first 60 bits are the same for every surface:
 *
 *   surface        3 bits   where the chart was drawn (`WatermarkSurface`, 0 = unknown)
 *   resourceType   3 bits   Universe / User / Group (0 = unknown)
 *   resourceId    40 bits   universe, user or group id (~1.1e12 max)
 *   renderDay     14 bits   days since 2026-01-01 UTC (about 44 years)
 *
 * The other 40 bits depend on the surface. Query charts (fixed page, Explore,
 * custom dashboard, Build, assistant signal):
 *
 *   metricId      13 bits   query registry id (0 = absent)
 *   breakdownDim  13 bits   query registry id (0 = absent)
 *   filterDim     13 bits   query registry id (0 = absent)
 *   reserved       1 bit    zero
 *
 * Assistant charts without a single known metric:
 *
 *   conversationRef 32 bits first 32 bits of the conversation GUID
 *   reserved         8 bits zero
 *
 * Filter values, date range and granularity are not stored; the screenshot
 * usually shows them. The 100 bits sit in 13 bytes, with the last byte's low
 * four bits zero. Ids come from `@rbx/creator-analytics-config` (see `./queryRegistry`).
 */

import {
  ATTRIBUTION_BIT_LENGTH,
  ATTRIBUTION_BYTE_LENGTH,
  ATTRIBUTION_PADDING_BITS,
} from './core/payload';
import {
  dimensionIdFromName,
  dimensionNameFromId,
  metricIdFromName,
  metricNameFromId,
} from './queryRegistry';

/**
 * Append-only surface ids. Never renumber an entry; add new surfaces with the
 * next free id so old screenshots stay decodable. 0 and 7 are reserved.
 */
export const WatermarkSurface = {
  FixedPage: 1,
  Explore: 2,
  CustomDashboard: 3,
  Assistant: 4,
  Build: 5,
  AssistantSignal: 6,
} as const;

export type WatermarkSurface = (typeof WatermarkSurface)[keyof typeof WatermarkSurface];

/** Queried resource types. The 3-bit field allows 7 non-zero ids. */
export const WatermarkResourceType = {
  Universe: 'Universe',
  User: 'User',
  Group: 'Group',
} as const;

export type WatermarkResourceType =
  (typeof WatermarkResourceType)[keyof typeof WatermarkResourceType];

/** Append-only resource-type ids, like the surface ids. */
const RESOURCE_TYPE_IDS: Record<WatermarkResourceType, number> = {
  [WatermarkResourceType.Universe]: 1,
  [WatermarkResourceType.User]: 2,
  [WatermarkResourceType.Group]: 3,
};

const RESOURCE_TYPE_BY_ID = new Map<number, WatermarkResourceType>([
  [RESOURCE_TYPE_IDS[WatermarkResourceType.Universe], WatermarkResourceType.Universe],
  [RESOURCE_TYPE_IDS[WatermarkResourceType.User], WatermarkResourceType.User],
  [RESOURCE_TYPE_IDS[WatermarkResourceType.Group], WatermarkResourceType.Group],
]);

function surfaceFromId(id: number): WatermarkSurface | null {
  return Object.values(WatermarkSurface).find((surface) => surface === id) ?? null;
}

const SURFACE_BITS = 3n;
const RESOURCE_TYPE_BITS = 3n;
const RESOURCE_ID_BITS = 40n;
const RENDER_DAY_BITS = 14n;
const REGISTRY_ID_BITS = 13n;
const QUERY_RESERVED_BITS = 1n;
const CONVERSATION_REF_BITS = 32n;
const ASSISTANT_RESERVED_BITS = 8n;
const CONVERSATION_REF_HEX_DIGITS = Number(CONVERSATION_REF_BITS) / 4;
/** The 100 bits sit in 13 bytes; the low 4 bits of the last byte are zero padding. */
const PADDING_BITS = BigInt(ATTRIBUTION_PADDING_BITS);

const MAX_RESOURCE_ID = (1n << RESOURCE_ID_BITS) - 1n;
const MAX_RENDER_DAY = (1n << RENDER_DAY_BITS) - 1n;
const MS_PER_DAY = 86_400_000;
/** Length of YYYY-MM-DD at the start of a UTC ISO timestamp. */
const ISO_DATE_LENGTH = 10;
/** Render day 0. */
const RENDER_DAY_EPOCH_MS = Date.UTC(2026, 0, 1);

const QUERY_BITS = 3n * REGISTRY_ID_BITS + QUERY_RESERVED_BITS;
const ASSISTANT_BITS = CONVERSATION_REF_BITS + ASSISTANT_RESERVED_BITS;
// Layout invariant: both surface layouts fill the same 40 bits after the shared 60.
if (
  SURFACE_BITS + RESOURCE_TYPE_BITS + RESOURCE_ID_BITS + RENDER_DAY_BITS + QUERY_BITS !==
    BigInt(ATTRIBUTION_BIT_LENGTH) ||
  QUERY_BITS !== ASSISTANT_BITS
) {
  throw new Error('attribution layout must total 100 bits');
}

type QuerySurface =
  | typeof WatermarkSurface.FixedPage
  | typeof WatermarkSurface.Explore
  | typeof WatermarkSurface.CustomDashboard
  | typeof WatermarkSurface.Build
  | typeof WatermarkSurface.AssistantSignal;

type AttributionBase = {
  resourceType: WatermarkResourceType;
  /** Positive universe, user or group id. */
  resourceId: number | string | bigint;
  /** When the chart was drawn. Stored as a UTC day. */
  renderedAt: Date;
};

export type QueryAttribution = AttributionBase & {
  surface: QuerySurface;
  /**
   * RAQI metric name, e.g. `SessionDurationSecondsAvg`. A UI alias resolves to its default API
   * metric. Leave it out when the chart does not plot exactly one API metric; the rest of the
   * attribution is still stored.
   */
  metric?: string | null;
  /** Single breakdown dimension name. */
  breakdownDimension?: string | null;
  /** Optional filter hint. An absent dimension does not mean the query was unfiltered. */
  filterDimension?: string | null;
};

export type AssistantAttribution = AttributionBase & {
  surface: typeof WatermarkSurface.Assistant;
  /** Conversation GUID. Its first 32 bits are stored. */
  conversationId: string;
};

export type Attribution = QueryAttribution | AssistantAttribution;

/** What `unpackAttribution` recovers. Ids that don't resolve come back as null. */
export type ResolvedAttribution = {
  surface: WatermarkSurface | null;
  resourceType: WatermarkResourceType | null;
  /** Decimal string; the id can exceed 2^32. */
  resourceId: string;
  /** UTC date the chart was drawn, `YYYY-MM-DD`. */
  renderDate: string;
  /** Set for query surfaces. */
  query: {
    /** Canonical API metric name. */
    metric: string | null;
    breakdownDimension: string | null;
    filterDimension: string | null;
  } | null;
  /** First 32 bits of the conversation GUID as 8 hex digits. Set for the assistant surface. */
  conversationRef: string | null;
};

function mask(bits: bigint): bigint {
  return (1n << bits) - 1n;
}

function toResourceId(value: number | string | bigint): bigint {
  if (typeof value === 'string' && value.trim().length === 0) {
    throw new RangeError('resourceId must be a positive integer, got an empty string');
  }
  let resourceId: bigint;
  try {
    resourceId = typeof value === 'bigint' ? value : BigInt(value);
  } catch (error) {
    throw new RangeError(`resourceId must be an integer, got ${String(value)}`, { cause: error });
  }
  if (resourceId <= 0n || resourceId > MAX_RESOURCE_ID) {
    throw new RangeError(`resourceId must be between 1 and ${MAX_RESOURCE_ID}, got ${resourceId}`);
  }
  return resourceId;
}

/** Days since 2026-01-01 UTC, clamped to the 14-bit field. */
function toRenderDay(renderedAt: Date): bigint {
  const day = Math.floor((renderedAt.getTime() - RENDER_DAY_EPOCH_MS) / MS_PER_DAY);
  return BigInt(Number.isFinite(day) ? Math.max(0, Math.min(Number(MAX_RENDER_DAY), day)) : 0);
}

const GUID_PATTERN = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/iu;

/** First 8 hex digits of a GUID, as the 32-bit conversation reference. */
function toConversationRef(conversationId: string): bigint {
  if (!GUID_PATTERN.test(conversationId)) {
    throw new RangeError(`conversationId must be a GUID, got ${conversationId}`);
  }
  return BigInt(`0x${conversationId.replaceAll('-', '').slice(0, CONVERSATION_REF_HEX_DIGITS)}`);
}

function assertFitsRegistryField(kind: string, id: number): void {
  if (id > Number(mask(REGISTRY_ID_BITS))) {
    throw new RangeError(`${kind} id ${id} exceeds the ${REGISTRY_ID_BITS}-bit field`);
  }
}

function bigIntToBytes(value: bigint, length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  let remaining = value;
  for (let index = length - 1; index >= 0; index -= 1) {
    bytes[index] = Number(remaining & 255n);
    remaining >>= 8n;
  }
  return bytes;
}

/**
 * Pack an attribution into the 13 attribution bytes of a payload. An unknown
 * metric or dimension name (or resource type) is stored as id 0, "absent". It
 * throws a `RangeError` on a resource id or conversation id that cannot be stored.
 */
export function packAttribution(attribution: Attribution): Uint8Array {
  let packed = BigInt(attribution.surface);
  packed =
    (packed << RESOURCE_TYPE_BITS) | BigInt(RESOURCE_TYPE_IDS[attribution.resourceType] ?? 0);
  packed = (packed << RESOURCE_ID_BITS) | toResourceId(attribution.resourceId);
  packed = (packed << RENDER_DAY_BITS) | toRenderDay(attribution.renderedAt);

  if (attribution.surface === WatermarkSurface.Assistant) {
    packed = (packed << CONVERSATION_REF_BITS) | toConversationRef(attribution.conversationId);
    packed <<= ASSISTANT_RESERVED_BITS;
  } else {
    for (const [kind, id] of [
      ['metric', metricIdFromName(attribution.metric)],
      ['breakdown dimension', dimensionIdFromName(attribution.breakdownDimension)],
      ['filter dimension', dimensionIdFromName(attribution.filterDimension)],
    ] as const) {
      assertFitsRegistryField(kind, id);
      packed = (packed << REGISTRY_ID_BITS) | BigInt(id);
    }
    packed <<= QUERY_RESERVED_BITS;
  }
  return bigIntToBytes(packed << PADDING_BITS, ATTRIBUTION_BYTE_LENGTH);
}

/** Unpack the 13 attribution bytes of a decoded payload. */
export function unpackAttribution(attribution: Uint8Array): ResolvedAttribution {
  if (attribution.length !== ATTRIBUTION_BYTE_LENGTH) {
    throw new Error(
      `attribution must be ${ATTRIBUTION_BYTE_LENGTH} bytes, got ${attribution.length}`,
    );
  }
  let packed = 0n;
  for (const byte of attribution) {
    packed = (packed << 8n) | BigInt(byte);
  }
  packed >>= PADDING_BITS;

  // The surface decides how the last 40 bits read, so take the fixed prefix first.
  const tail = packed & mask(QUERY_BITS);
  packed >>= QUERY_BITS;
  const renderDay = Number(packed & mask(RENDER_DAY_BITS));
  packed >>= RENDER_DAY_BITS;
  const resourceId = packed & mask(RESOURCE_ID_BITS);
  packed >>= RESOURCE_ID_BITS;
  const resourceTypeId = Number(packed & mask(RESOURCE_TYPE_BITS));
  packed >>= RESOURCE_TYPE_BITS;
  const surfaceId = Number(packed & mask(SURFACE_BITS));

  const surface = surfaceFromId(surfaceId);
  const renderDate = new Date(RENDER_DAY_EPOCH_MS + renderDay * MS_PER_DAY)
    .toISOString()
    .slice(0, ISO_DATE_LENGTH);

  let query: ResolvedAttribution['query'] = null;
  let conversationRef: string | null = null;
  if (surface === WatermarkSurface.Assistant) {
    conversationRef = (tail >> ASSISTANT_RESERVED_BITS)
      .toString(16)
      .padStart(CONVERSATION_REF_HEX_DIGITS, '0');
  } else if (surface !== null) {
    let rest = tail >> QUERY_RESERVED_BITS;
    const filterId = Number(rest & mask(REGISTRY_ID_BITS));
    rest >>= REGISTRY_ID_BITS;
    const breakdownId = Number(rest & mask(REGISTRY_ID_BITS));
    rest >>= REGISTRY_ID_BITS;
    query = {
      metric: metricNameFromId(Number(rest)),
      breakdownDimension: dimensionNameFromId(breakdownId),
      filterDimension: dimensionNameFromId(filterId),
    };
  }

  return {
    surface,
    resourceType: RESOURCE_TYPE_BY_ID.get(resourceTypeId) ?? null,
    resourceId: resourceId.toString(),
    renderDate,
    query,
    conversationRef,
  };
}
