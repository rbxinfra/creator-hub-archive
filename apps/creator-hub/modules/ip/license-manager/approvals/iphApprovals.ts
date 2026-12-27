import type {
  ApprovalResponse,
  ApprovalsListApprovalsByAccountRequest,
  ListApprovalsResponse,
} from '@rbx/client-content-licensing-api/v1';
import { ItemTargetType } from '@rbx/client-marketplace-items-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import marketplaceItemsClient from '@modules/clients/marketplaceitems';
import { CreatorType } from '@modules/miscellaneous/common';
import { getAgreementTargetCreator, getTargetAccountCreator } from '../utils/agreementCreator';

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'Invalid';
export type ApprovalDecision =
  | { action: 'Approve'; reason?: never }
  | { action: 'Reject'; reason: string };

export type ApprovalArtwork = { kind: 'Asset' | 'Bundle'; id: number };

type ApprovalAgreement = {
  licenseName?: string;
  listingArtworkId?: number;
  creatorLabel?: string;
  creatorUsername?: string;
};

export interface IphApprovalsSource {
  listPage: (
    request: ApprovalsListApprovalsByAccountRequest,
    signal?: AbortSignal,
  ) => Promise<ListApprovalsResponse>;
  decide: (accountId: string, approvalId: string, decision: ApprovalDecision) => Promise<void>;
  getAgreement: (
    accountId: string,
    agreementId: string,
    targetAccountId?: string,
  ) => Promise<ApprovalAgreement>;
  getCollectibleArtwork: (ids: string[]) => Promise<Map<string, ApprovalArtwork>>;
}

export const liveIphApprovalsSource: IphApprovalsSource = {
  listPage: (request, signal) => contentLicensingClient.listIphApprovals(request, signal),
  decide: (accountId, approvalId, { action, reason }) =>
    contentLicensingClient.processIphApprovalDecision(accountId, approvalId, action, reason),
  getAgreement: async (accountId, agreementId, targetAccountId) => {
    const agreement = await contentLicensingClient.getIphAgreement(accountId, agreementId);
    const target = agreement.agreementTargets?.find(
      ({ contentType }) => contentType === 'User' || contentType === 'Group',
    );
    const creator =
      (await getAgreementTargetCreator(target?.contentId, target?.contentType)) ??
      (targetAccountId ? await getTargetAccountCreator(targetAccountId) : undefined);
    const creatorUsername =
      creator?.creatorType === CreatorType.User ? creator.creatorName : undefined;
    return {
      licenseName: agreement.license?.name ?? undefined,
      listingArtworkId: agreement.listing?.thumbnailAssetIds?.[0],
      creatorLabel: creatorUsername ? `@${creatorUsername}` : creator?.creatorName,
      creatorUsername,
    };
  },
  getCollectibleArtwork: async (ids) => {
    const artwork = new Map<string, ApprovalArtwork>();
    if (ids.length === 0) {
      return artwork;
    }
    const requestedIds = new Set(ids);
    const items = await marketplaceItemsClient.getCollectibleItemsDetails([...requestedIds]);
    for (const { collectibleItemId, itemTargetId, itemTargetType } of items) {
      if (
        !collectibleItemId ||
        !requestedIds.has(collectibleItemId) ||
        !itemTargetId ||
        !Number.isSafeInteger(itemTargetId) ||
        itemTargetId <= 0
      ) {
        continue;
      }
      if (itemTargetType === ItemTargetType.NUMBER_1) {
        artwork.set(collectibleItemId, { kind: 'Asset', id: itemTargetId });
      } else if (itemTargetType === ItemTargetType.NUMBER_2) {
        artwork.set(collectibleItemId, { kind: 'Bundle', id: itemTargetId });
      }
    }
    return artwork;
  },
};

export const listAllIphApprovals = async (
  source: IphApprovalsSource,
  accountId: string,
  signal: AbortSignal,
) => {
  const rows = new Map<string, ApprovalResponse>();
  const seenTokens = new Set<string>();
  let pageToken: string | undefined;
  do {
    signal.throwIfAborted();
    const page = await source.listPage({ accountId, pageSize: 100, pageToken }, signal);
    for (const row of page.approvals ?? []) {
      if (!row.id || row.accountId?.toLowerCase() !== accountId.toLowerCase()) {
        throw new Error('Invalid IP holder approval identity');
      }
      if (!rows.has(row.id)) {
        rows.set(row.id, row);
      }
    }
    pageToken = page.nextPageToken || undefined;
    if (pageToken) {
      if (seenTokens.has(pageToken)) {
        throw new Error('Repeated IP holder approvals page token');
      }
      seenTokens.add(pageToken);
    }
  } while (pageToken);
  return [...rows.values()];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
const integer = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
const boolean = (value: unknown) => (typeof value === 'boolean' ? value : undefined);
const storedDate = (value: unknown) => {
  const timestamp = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? new Date(timestamp) : undefined;
};

export const normalizeIphApproval = (row: ApprovalResponse) => {
  const contentBody: unknown = row.contentBody;
  const body = isRecord(contentBody) ? contentBody : {};
  const itemKind = row.contentType;
  const targetId = Number(row.contentId);
  const artwork =
    (itemKind === 'Asset' || itemKind === 'Bundle') &&
    Number.isSafeInteger(targetId) &&
    targetId > 0 &&
    String(targetId) === row.contentId
      ? { kind: itemKind, id: targetId }
      : undefined;
  const collectibleType: 'Limited' | 'NonLimited' | undefined =
    body.publishingType === 1 ? 'Limited' : body.publishingType === 2 ? 'NonLimited' : undefined;
  const isResellable =
    body.resaleRestriction === 1 ? true : body.resaleRestriction === 2 ? false : undefined;
  const isFree = boolean(body.isFree);
  const priceInRobux = integer(body.priceInRobux);
  const priceOffset = integer(body.priceOffset);
  const regionalPricing = boolean(body.optOutFromRegionalPricing);
  const saleLocation = isRecord(body.saleLocationConfiguration)
    ? body.saleLocationConfiguration
    : {};
  const location = saleLocation.saleLocationType;
  const saleLocationType: 1 | 2 | 3 | 4 | undefined =
    location === 1 || location === 2 || location === 3 || location === 4 ? location : undefined;
  const places: unknown = saleLocation.places;
  const placeIds = Array.isArray(places)
    ? places.map(integer).filter((id) => id !== undefined && id > 0)
    : [];
  const quantity = integer(body.quantity);
  const quantityLimitPerUser = integer(body.quantityLimitPerUser);
  const isEdit = itemKind === 'Collectible';
  const isLegacyEdit = isEdit && 'saleStatus' in body;
  const onSale = body.saleStatus === 0 ? true : body.saleStatus === 1 ? false : undefined;
  const onSaleTime = storedDate(body.onSaleTime);
  const offSaleTime = storedDate(body.offSaleTime);
  const rentalOptIn = boolean(body.isRentalOptIn);
  const version = integer(row.contentVersion);
  const status: ApprovalStatus =
    row.status === 'Pending' ||
    row.status === 'Approved' ||
    row.status === 'Rejected' ||
    row.status === 'Cancelled'
      ? row.status
      : 'Invalid';
  const createdAt =
    row.createdAt instanceof Date && Number.isFinite(row.createdAt.getTime())
      ? row.createdAt
      : undefined;

  // The HTTP list exposes the saved Item Configuration JSON for both legacy and typed
  // submissions. Historical edits have sale status but no name, item type, or quantity.
  const canReview =
    status === 'Pending' &&
    !!(row.id && row.agreementId && row.contentId && createdAt) &&
    (isEdit
      ? /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(row.contentId ?? '')
      : artwork !== undefined &&
        body.targetType === (itemKind === 'Asset' ? 0 : 1) &&
        body.targetId === targetId) &&
    (isLegacyEdit
      ? onSale !== undefined
      : collectibleType !== undefined && quantity !== undefined) &&
    isResellable !== undefined &&
    (body.quantityLimitPerUser == null || quantityLimitPerUser !== undefined) &&
    (body.name == null || typeof body.name === 'string') &&
    (body.description == null || typeof body.description === 'string') &&
    (body.onSaleTime == null || onSaleTime !== undefined) &&
    (body.offSaleTime == null || offSaleTime !== undefined) &&
    (body.isRentalOptIn == null || rentalOptIn !== undefined) &&
    (isFree === true ||
      (isFree === false &&
        priceInRobux !== undefined &&
        priceOffset !== undefined &&
        regionalPricing !== undefined)) &&
    saleLocationType !== undefined &&
    (places == null || (Array.isArray(places) && placeIds.length === places.length));

  return {
    id: row.id ?? '',
    agreementId: row.agreementId ?? undefined,
    targetAccountId: row.targetAccountId ?? undefined,
    itemId: row.contentId ?? undefined,
    itemKind: itemKind === 'Asset' || itemKind === 'Bundle' || isEdit ? itemKind : undefined,
    artwork,
    contentName: text(body.name)?.trim() || undefined,
    description: text(body.description),
    contentVersion: version && version > 0 ? version : undefined,
    collectibleType,
    quantity,
    quantityLimitPerUser,
    isResellable,
    isFree,
    priceInRobux,
    priceOffset,
    regionalPricing: regionalPricing === undefined ? undefined : !regionalPricing,
    saleLocationType,
    placeIds,
    onSale,
    onSaleTime,
    offSaleTime,
    rentalOptIn,
    createdAt,
    status,
    decisionNote: row.decisionNote,
    canReview,
  };
};
