import {
  AmountBreakdownState,
  EarningsSource,
  EarningsSummaryState,
  EntityReferenceType,
  FiatMovementType,
  FiatTransactionItemType,
  FiatTransactionStatus,
  PayoutRateCategory,
  ProductType,
  ThumbnailTargetType,
  VirtualTransactionStatus,
  VirtualTransactionType,
  WalletPayoutStatus,
} from '@rbx/client-transaction-history-api/v1';
import type {
  EntityReference,
  FiatTransactionDetail,
  FiatTransactionSummary,
  LinkedFiatTransaction,
  MoneyAmount,
  PayoutRateCategoryEarnings,
  ThumbnailReference,
  VirtualTransactionDetail,
  VirtualTransactionSummary,
  WalletPayoutEarningsSummary,
} from '@rbx/client-transaction-history-api/v1';
import type {
  FiatAmountBreakdown,
  FiatLinkedTransaction,
  FiatPurchaseBreakdown,
  FiatTransaction,
  PayoutRateEarnings,
  TransactionAmount,
  TransactionSource,
  TransactionThumbnailTarget,
  VirtualTransaction,
  WalletPayoutEarnings,
} from '../types';
import { compareDecimalMagnitudes, subtractDecimalMagnitudes } from './transactionFilters';
import { parseThumbnailTargetId } from './transactionThumbnails';

const DecimalPattern = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const IntegerPattern = /^-?(?:0|[1-9]\d*)$/;
const CurrencyPattern = /^[A-Z]{3}$/;

const FiatStatuses: readonly string[] = Object.values(FiatTransactionStatus);
const VirtualStatuses: readonly string[] = Object.values(VirtualTransactionStatus);
const FiatMovementTypes: readonly string[] = Object.values(FiatMovementType);
const FiatTransactionItemTypes: readonly string[] = Object.values(FiatTransactionItemType);
const VirtualTransactionTypes: readonly string[] = Object.values(VirtualTransactionType);
const EarningsSources: readonly string[] = Object.values(EarningsSource);
const ThumbnailTargetTypes: readonly string[] = Object.values(ThumbnailTargetType);
const ProductTypes: readonly string[] = Object.values(ProductType);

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

// User ID 1 is the Roblox account itself.
const RobloxUserId = '1';
const UnknownSource: TransactionSource = { kind: 'unknown', displayName: '' };
const PlatformSource: TransactionSource = { kind: 'platform', displayName: '' };
const PlatformAdsSource: TransactionSource = { kind: 'platform', displayName: '', isAds: true };

const IdentifiedSourceKinds: Partial<Record<string, TransactionSource['kind']>> = {
  [EntityReferenceType.User]: 'user',
  [EntityReferenceType.Group]: 'group',
  [EntityReferenceType.Experience]: 'experience',
  [EntityReferenceType.Beneficiary]: 'beneficiary',
};

const mapSource = (reference: EntityReference | null | undefined): TransactionSource => {
  if (
    reference?.type === EntityReferenceType.System ||
    (reference?.type === EntityReferenceType.User && reference.id === RobloxUserId)
  ) {
    return PlatformSource;
  }
  const kind = reference?.type ? IdentifiedSourceKinds[reference.type] : undefined;
  if (!reference?.id || kind === undefined) {
    return UnknownSource;
  }

  const displayName = reference.displayName?.trim();
  return {
    kind,
    id: reference.id,
    displayName: displayName?.length ? displayName : reference.id,
  };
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

  const source = mapSource(transaction.counterparty);
  const amount = mapAmount(originalRobuxAmount, 'Robux', true);
  if (amount === null || amount.currency !== 'Robux') {
    return null;
  }

  const productType = transaction.product?.type;
  const productId = transaction.product?.productId?.trim();
  const product =
    transaction.product?.id && transaction.product.displayName?.trim()
      ? {
          id: transaction.product.id,
          displayName: transaction.product.displayName.trim(),
          ...(hasValue(ProductTypes, productType) ? { type: productType } : {}),
          ...(productId ? { productId } : {}),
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
  if (mapped === null) {
    return null;
  }
  const walletTransactionId = transaction.linkedWalletPayout?.walletTransactionId;
  if (transaction.walletPayoutStatus === WalletPayoutStatus.Awaiting) {
    return { ...mapped, walletPayout: { status: 'processing' } };
  }
  if (transaction.walletPayoutStatus === WalletPayoutStatus.Paid && walletTransactionId) {
    return { ...mapped, walletPayout: { status: 'paid', transactionId: walletTransactionId } };
  }
  return mapped;
};

const PurchaseMovementTypes: readonly FiatMovementType[] = [
  FiatMovementType.RobuxPurchase,
  FiatMovementType.AdPurchase,
];

// The amount already includes the tax, so a tax in another currency or larger than the amount is unusable.
// THS sends a zero tax for an untaxed purchase, which would only repeat the total.
const mapPurchaseBreakdown = (
  movementType: FiatMovementType,
  salesTax: MoneyAmount | null | undefined,
  amount: TransactionAmount,
): FiatPurchaseBreakdown | undefined => {
  if (!PurchaseMovementTypes.includes(movementType)) {
    return undefined;
  }
  const tax = mapAmount(salesTax?.value, salesTax?.currency, false);
  if (
    tax?.direction !== 'credit' ||
    tax.currency !== amount.currency ||
    compareDecimalMagnitudes(tax.magnitude, '0') !== 1
  ) {
    return undefined;
  }
  const subtotalMagnitude = subtractDecimalMagnitudes(amount.magnitude, tax.magnitude);
  return subtotalMagnitude === null
    ? undefined
    : { subtotalMagnitude, taxMagnitude: tax.magnitude, currency: amount.currency };
};

const mapLinkedFiatTransaction = (
  linked: LinkedFiatTransaction,
  parentId: string,
): FiatLinkedTransaction | null => {
  const id = linked.transactionId?.trim();
  if (
    !id ||
    id === parentId ||
    !isValidDate(linked.issuedAt) ||
    (linked.paidAt != null && !isValidDate(linked.paidAt)) ||
    !hasValue(FiatTransactionItemTypes, linked.itemType) ||
    !hasValue(FiatStatuses, linked.status)
  ) {
    return null;
  }

  const amount = mapAmount(linked.amount?.value, linked.amount?.currency, false);
  if (amount === null) {
    return null;
  }

  return {
    id,
    itemType: linked.itemType,
    status: linked.status,
    issuedAt: linked.issuedAt.toISOString(),
    ...(linked.paidAt != null ? { paidAt: linked.paidAt.toISOString() } : {}),
    amount,
  };
};

const mapLinkedFiatTransactions = (
  linkedTransactions: LinkedFiatTransaction[] | undefined,
  parentId: string,
): FiatLinkedTransaction[] => {
  if (!linkedTransactions?.length) {
    return [];
  }
  const seen = new Set<string>();
  return linkedTransactions.flatMap((linked) => {
    const mapped = mapLinkedFiatTransaction(linked, parentId);
    if (mapped === null || seen.has(mapped.id)) {
      return [];
    }
    seen.add(mapped.id);
    return [mapped];
  });
};

// Linked summaries omit fields they share with the parent movement row.
export const synthesizeLinkedFiatTransaction = (
  parent: FiatTransaction,
  linked: FiatLinkedTransaction,
): FiatTransaction => ({
  id: linked.id,
  ...(parent.displayId !== undefined ? { displayId: parent.displayId } : {}),
  issuedAt: linked.issuedAt,
  ...(linked.paidAt !== undefined ? { paidAt: linked.paidAt } : {}),
  source: parent.source,
  movementType: parent.movementType,
  itemType: linked.itemType,
  earningsSources: [],
  status: linked.status,
  amount: linked.amount,
});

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

  const counterparty = mapSource(transaction.counterparty);
  // Payments sends no legal entity, so an ad purchase is the only Roblox Ads movement we can identify.
  const source =
    counterparty.kind === 'platform' && movementType === FiatMovementType.AdPurchase
      ? PlatformAdsSource
      : counterparty;
  const amount = mapAmount(transaction.amount?.value, transaction.amount?.currency, false);
  const earningsSources = transaction.earningsSources ?? [];
  const relatedCount = transaction.payoutSourceSummary?.sourceReferenceCount;
  if (
    amount === null ||
    !earningsSources.every((value) => hasValue(EarningsSources, value)) ||
    (relatedCount !== undefined && (!Number.isSafeInteger(relatedCount) || relatedCount < 0))
  ) {
    return null;
  }

  const itemType = transaction.itemType ?? undefined;
  const displayId = transaction.displayTransactionId?.trim();
  const productName = transaction.productName?.trim();
  const purchaseBreakdown = mapPurchaseBreakdown(movementType, transaction.salesTax, amount);
  const linkedTransactions = mapLinkedFiatTransactions(
    transaction.linkedTransactions,
    transactionId,
  );
  return {
    id: transactionId,
    ...(displayId ? { displayId } : {}),
    issuedAt: issuedAt.toISOString(),
    source,
    movementType,
    ...(hasValue(FiatTransactionItemTypes, itemType) ? { itemType } : {}),
    earningsSources,
    status,
    amount,
    ...(relatedCount !== undefined ? { relatedVirtualTransactionCount: relatedCount } : {}),
    ...(productName ? { productName } : {}),
    ...(purchaseBreakdown ? { purchaseBreakdown } : {}),
    ...(linkedTransactions.length > 0 ? { linkedTransactions } : {}),
  };
};

export const mapFiatTransactions = (
  transactions: FiatTransactionSummary[] | undefined,
): FiatTransaction[] =>
  transactions?.flatMap((transaction) => {
    const mapped = mapFiatTransaction(transaction);
    return mapped ? [mapped] : [];
  }) ?? [];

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
  const linkedTransactionIds = [
    ...new Set(
      transaction.linkedTransactionIds?.filter((id) => id.length > 0 && id !== mapped.id) ?? [],
    ),
  ];
  return {
    ...mapped,
    ...(transaction.paidAt != null ? { paidAt: transaction.paidAt.toISOString() } : {}),
    ...(amountBreakdown ? { amountBreakdown } : {}),
    ...(linkedTransactionIds.length > 0 ? { linkedTransactionIds } : {}),
  };
};

const PayoutRateCategories: Partial<Record<PayoutRateCategory, PayoutRateEarnings['category']>> = {
  [PayoutRateCategory.O18]: 'o18',
  [PayoutRateCategory.StandardRate]: 'standardRate',
};
const PayoutRateCategoryOrder: readonly PayoutRateEarnings['category'][] = ['o18', 'standardRate'];
const payoutRateRank = ({ category }: PayoutRateEarnings) =>
  PayoutRateCategoryOrder.indexOf(category);

const mapRobuxMagnitude = (value: string | null | undefined): string | null => {
  const amount = mapAmount(value ?? undefined, 'Robux', true);
  return amount?.direction === 'credit' ? amount.magnitude : null;
};

const mapPayoutRateEarnings = ({
  category,
  amountRobux,
  earned,
  ratePerRobux,
}: PayoutRateCategoryEarnings): PayoutRateEarnings | null => {
  const mappedCategory = PayoutRateCategories[category];
  const robuxMagnitude = mapRobuxMagnitude(amountRobux);
  const earnedAmount = mapAmount(earned.value, earned.currency, false);
  const rateAmount = mapAmount(ratePerRobux.value, ratePerRobux.currency, false);
  if (
    mappedCategory === undefined ||
    robuxMagnitude === null ||
    earnedAmount?.direction !== 'credit' ||
    rateAmount?.direction !== 'credit' ||
    rateAmount.currency !== earnedAmount.currency
  ) {
    return null;
  }
  return {
    category: mappedCategory,
    robuxMagnitude,
    earnedMagnitude: earnedAmount.magnitude,
    ratePerRobuxMagnitude: rateAmount.magnitude,
    currency: earnedAmount.currency,
  };
};

// Untagged or unrecognized earnings still count toward totalRobux, so any of them makes the breakdown unshowable.
export const mapWalletPayoutEarnings = (
  summary: WalletPayoutEarningsSummary | undefined,
): WalletPayoutEarnings | null => {
  if (summary?.state !== EarningsSummaryState.Available || summary.categories.length === 0) {
    return null;
  }
  const totalRobuxMagnitude = mapRobuxMagnitude(summary.totalRobux);
  const categories = summary.categories.flatMap((category) => {
    const mapped = mapPayoutRateEarnings(category);
    return mapped ? [mapped] : [];
  });
  if (totalRobuxMagnitude === null || categories.length !== summary.categories.length) {
    return null;
  }
  categories.sort((a, b) => payoutRateRank(a) - payoutRateRank(b));
  return { totalRobuxMagnitude, categories };
};
