import {
  AmountBreakdownState,
  EarningsSource,
  EntityReferenceType,
  FiatMovementType,
  FiatTransactionStatus,
  ThumbnailTargetType,
  VirtualTransactionStatus,
  VirtualTransactionType,
} from '@rbx/client-transaction-history-api/v1';
import type {
  EntityReference,
  FiatTransactionDetail,
  FiatTransactionSummary,
  ThumbnailReference,
  VirtualTransactionDetail,
  VirtualTransactionSummary,
} from '@rbx/client-transaction-history-api/v1';
import type {
  FiatAmountBreakdown,
  FiatTransaction,
  TransactionAmount,
  TransactionSource,
  TransactionThumbnailTarget,
  VirtualTransaction,
} from '../types';
import { parseThumbnailTargetId } from './transactionThumbnails';

const DecimalPattern = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const IntegerPattern = /^-?(?:0|[1-9]\d*)$/;
const CurrencyPattern = /^[A-Z]{3}$/;

const FiatStatuses: readonly string[] = Object.values(FiatTransactionStatus);
const VirtualStatuses: readonly string[] = Object.values(VirtualTransactionStatus);
const FiatMovementTypes: readonly string[] = Object.values(FiatMovementType);
const VirtualTransactionTypes: readonly string[] = Object.values(VirtualTransactionType);
const EarningsSources: readonly string[] = Object.values(EarningsSource);
const EntityReferenceTypes: readonly string[] = Object.values(EntityReferenceType);
const ThumbnailTargetTypes: readonly string[] = Object.values(ThumbnailTargetType);

const isValidDate = (value: Date | undefined | null): value is Date =>
  value instanceof Date && !Number.isNaN(value.getTime());

const hasValue = (values: readonly string[], value: string | undefined): value is string =>
  value !== undefined && values.includes(value);

const mapAmount = (
  signedValue: string | undefined,
  currency: string | undefined,
  integerOnly: boolean,
): TransactionAmount | null => {
  const pattern = integerOnly ? IntegerPattern : DecimalPattern;
  if (
    signedValue === undefined ||
    !pattern.test(signedValue) ||
    currency === undefined ||
    (integerOnly ? currency !== 'Robux' : !CurrencyPattern.test(currency))
  ) {
    return null;
  }

  const isNegative = signedValue.startsWith('-') && !/^-0(?:\.0+)?$/.test(signedValue);
  return {
    magnitude: signedValue.startsWith('-') ? signedValue.slice(1) : signedValue,
    currency,
    direction: isNegative ? 'debit' : 'credit',
  };
};

const mapSource = (reference: EntityReference | null | undefined): TransactionSource | null => {
  if (reference === null || reference === undefined) {
    return { kind: 'platform', displayName: 'Roblox' };
  }
  if (!hasValue(EntityReferenceTypes, reference.type)) {
    return null;
  }

  const requiresId =
    reference.type === EntityReferenceType.User ||
    reference.type === EntityReferenceType.Group ||
    reference.type === EntityReferenceType.Experience;
  if (requiresId && !reference.id) {
    return null;
  }

  const kind =
    reference.type === EntityReferenceType.User
      ? 'user'
      : reference.type === EntityReferenceType.Group
        ? 'group'
        : reference.type === EntityReferenceType.Experience
          ? 'experience'
          : 'platform';
  const displayName = reference.displayName?.trim();
  return {
    kind,
    ...(reference.id ? { id: reference.id } : {}),
    displayName: displayName?.length ? displayName : (reference.id ?? 'Roblox'),
  };
};

const mapFiatSource = (transaction: FiatTransactionSummary): TransactionSource | null => {
  const reference = transaction.source ?? transaction.counterparty;
  if (reference == null && transaction.beneficiary != null) {
    const id = transaction.beneficiary.id?.trim();
    const displayName = transaction.beneficiary.displayName?.trim();
    if (id || displayName) {
      return {
        kind: 'beneficiary',
        ...(id ? { id } : {}),
        displayName: displayName?.length ? displayName : (id ?? ''),
      };
    }
  }
  return mapSource(reference);
};

const mapLocation = (transaction: VirtualTransactionSummary) => {
  const id = transaction.experience?.id;
  const displayName = transaction.experience?.displayName?.trim();
  if (!id || !displayName) {
    return undefined;
  }
  const rootPlaceId = transaction.experience?.rootPlaceId?.trim();
  return {
    id,
    displayName,
    ...(rootPlaceId ? { rootPlaceId } : {}),
  };
};

export const mapThumbnailTarget = (
  thumbnail: ThumbnailReference | null | undefined,
): TransactionThumbnailTarget | undefined => {
  if (thumbnail?.type === undefined || !hasValue(ThumbnailTargetTypes, thumbnail.type)) {
    return undefined;
  }
  const id = parseThumbnailTargetId(thumbnail.targetId);
  return {
    type: thumbnail.type,
    ...(id === undefined ? {} : { id }),
  };
};

export const mapVirtualTransaction = (
  transaction: VirtualTransactionSummary,
): VirtualTransaction | null => {
  const { transactionId, issuedAt, status, virtualType, originalRobuxAmount } = transaction;
  if (
    !transactionId ||
    !isValidDate(issuedAt) ||
    !hasValue(VirtualStatuses, status) ||
    !hasValue(VirtualTransactionTypes, virtualType)
  ) {
    return null;
  }

  const source = mapSource(transaction.source ?? transaction.counterparty);
  const amount = mapAmount(originalRobuxAmount, 'Robux', true);
  if (source === null || amount === null || amount.currency !== 'Robux') {
    return null;
  }

  const product =
    transaction.product?.id && transaction.product.displayName?.trim()
      ? {
          id: transaction.product.id,
          displayName: transaction.product.displayName.trim(),
        }
      : undefined;
  const location = mapLocation(transaction);
  const thumbnail = mapThumbnailTarget(transaction.thumbnail ?? transaction.product?.thumbnail);

  return {
    id: transactionId,
    issuedAt: issuedAt.toISOString(),
    source,
    type: virtualType,
    status,
    amount: { ...amount, currency: 'Robux' },
    ...(product ? { product } : {}),
    ...(thumbnail ? { thumbnail } : {}),
    ...(location ? { location } : {}),
  };
};

export const mapVirtualTransactions = (
  transactions: VirtualTransactionSummary[] | undefined,
): VirtualTransaction[] =>
  transactions?.flatMap((transaction) => {
    const mapped = mapVirtualTransaction(transaction);
    return mapped ? [mapped] : [];
  }) ?? [];

export const mapVirtualTransactionDetail = (
  transaction: VirtualTransactionDetail | undefined,
): VirtualTransaction | null => {
  if (transaction === undefined) {
    return null;
  }
  const mapped = mapVirtualTransaction(transaction);
  if (mapped === null || transaction.linkedWalletPayout == null) {
    return mapped;
  }

  const { walletTransactionId, status } = transaction.linkedWalletPayout;
  if (!walletTransactionId || !hasValue(FiatStatuses, status)) {
    return null;
  }
  return {
    ...mapped,
    walletPayout: {
      status: status === FiatTransactionStatus.Paid ? 'paid' : 'processing',
      transactionId: walletTransactionId,
    },
  };
};

export const mapFiatTransaction = (transaction: FiatTransactionSummary): FiatTransaction | null => {
  const { transactionId, issuedAt, status, movementType } = transaction;
  if (
    !transactionId ||
    !isValidDate(issuedAt) ||
    !hasValue(FiatStatuses, status) ||
    !hasValue(FiatMovementTypes, movementType)
  ) {
    return null;
  }

  const source = mapFiatSource(transaction);
  const amount = mapAmount(transaction.amount?.value, transaction.amount?.currency, false);
  const earningsSources = transaction.earningsSources ?? [];
  const relatedCount = transaction.payoutSourceSummary?.sourceReferenceCount;
  if (
    source === null ||
    amount === null ||
    !earningsSources.every((value) => hasValue(EarningsSources, value)) ||
    (relatedCount !== undefined && (!Number.isSafeInteger(relatedCount) || relatedCount < 0))
  ) {
    return null;
  }

  return {
    id: transactionId,
    issuedAt: issuedAt.toISOString(),
    source,
    movementType,
    earningsSources,
    status,
    amount,
    ...(relatedCount !== undefined ? { relatedVirtualTransactionCount: relatedCount } : {}),
  };
};

export const mapFiatTransactions = (
  transactions: FiatTransactionSummary[] | undefined,
): FiatTransaction[] =>
  transactions?.flatMap((transaction) => {
    const mapped = mapFiatTransaction(transaction);
    return mapped ? [mapped] : [];
  }) ?? [];

/**
 * Replaces a beneficiary source's ID fallback with the creator's nickname when one is known, or
 * marks the name pending while the nickname lookup is still loading.
 */
export const applyBeneficiaryNickname = <T extends FiatTransaction>(
  transaction: T,
  nicknames: ReadonlyMap<string, string> | undefined,
  pending = false,
): T => {
  const { source } = transaction;
  if (source.kind !== 'beneficiary' || !source.id || source.displayName !== source.id) {
    return transaction;
  }
  const nickname = nicknames?.get(source.id);
  if (nickname !== undefined) {
    return { ...transaction, source: { ...source, displayName: nickname } };
  }
  return pending
    ? { ...transaction, source: { ...source, displayNamePending: true } }
    : transaction;
};

const mapAmountBreakdown = (
  breakdown: FiatTransactionDetail['amountBreakdown'],
): FiatAmountBreakdown | undefined => {
  if (breakdown?.state !== AmountBreakdownState.Available) {
    return undefined;
  }
  const gross = mapAmount(breakdown.gross ?? undefined, breakdown.currency, false);
  const withheld = mapAmount(breakdown.withheld ?? undefined, breakdown.currency, false);
  const net = mapAmount(breakdown.net ?? undefined, breakdown.currency, false);
  if (gross === null || withheld === null || net === null) {
    return undefined;
  }
  return {
    grossMagnitude: gross.magnitude,
    withheldMagnitude: withheld.magnitude,
    netMagnitude: net.magnitude,
    currency: gross.currency,
  };
};

export const mapFiatTransactionDetail = (
  transaction: FiatTransactionDetail | undefined,
): FiatTransaction | null => {
  if (transaction === undefined) {
    return null;
  }
  const mapped = mapFiatTransaction(transaction);
  if (mapped === null) {
    return null;
  }
  if (transaction.paidAt != null && !isValidDate(transaction.paidAt)) {
    return null;
  }
  const amountBreakdown = mapAmountBreakdown(transaction.amountBreakdown);
  return {
    ...mapped,
    ...(transaction.paidAt != null ? { paidAt: transaction.paidAt.toISOString() } : {}),
    ...(amountBreakdown ? { amountBreakdown } : {}),
  };
};
