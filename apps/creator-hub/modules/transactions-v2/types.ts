import type {
  EarningsSource,
  FiatMovementType,
  FiatTransactionItemType,
  FiatTransactionStatus,
  ProductType,
  ThumbnailTargetType,
  VirtualTransactionStatus,
  VirtualTransactionType,
} from '@rbx/client-transaction-history-api/v1';

export type TransactionDirection = 'credit' | 'debit';
export type TransactionSourceKind =
  | 'user'
  | 'group'
  | 'experience'
  | 'platform'
  | 'beneficiary'
  | 'unknown';
export type TransactionSourceFilter = 'all' | 'users' | 'groups' | 'roblox';
export type PayoutStatusFilter = 'all' | 'paidToWallet' | 'unpaid';
export type TransactionSortOrder = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export interface TransactionDateRange {
  start: Date | null;
  end: Date | null;
}

export interface TransactionAmount {
  /** Unsigned fixed-point magnitude. The transaction direction carries the sign. */
  magnitude: string;
  currency: string;
  direction: TransactionDirection;
}

export interface TransactionSource {
  kind: TransactionSourceKind;
  id?: string;
  /** Empty for `platform` and `unknown` sources, whose names are localized at render time. */
  displayName: string;
}

export interface RelatedProduct {
  id: string;
  displayName: string;
  /** Absent when the API omits the type or sends one this client doesn't know. */
  type?: ProductType;
}

export interface TransactionThumbnailTarget {
  type: ThumbnailTargetType;
  id?: number;
}

export interface TransactionLocation {
  id: string;
  displayName: string;
  rootPlaceId?: string;
}

export interface WalletPayout {
  status: 'paid' | 'processing';
  transactionId: string;
  paidAt?: string;
}

export interface FiatAmountBreakdown {
  grossMagnitude: string;
  withheldMagnitude: string;
  netMagnitude: string;
  currency: string;
}

export interface FiatTransaction {
  id: string;
  issuedAt: string;
  source: TransactionSource;
  movementType: FiatMovementType;
  /** Which part of the movement the row shows, such as a withdrawal's fee. */
  itemType?: FiatTransactionItemType;
  earningsSources: EarningsSource[];
  status: FiatTransactionStatus;
  amount: TransactionAmount;
  relatedVirtualTransactionCount?: number;
  paidAt?: string;
  amountBreakdown?: FiatAmountBreakdown;
  /** Row IDs of the same movement's other rows, such as a withdrawal's fee. Details only. */
  linkedTransactionIds?: string[];
}

export interface PayoutRateEarnings {
  category: 'o18' | 'standardRate';
  robuxMagnitude: string;
  earnedMagnitude: string;
  ratePerRobuxMagnitude: string;
  currency: string;
}

export interface WalletPayoutEarnings {
  totalRobuxMagnitude: string;
  categories: PayoutRateEarnings[];
}

export interface VirtualTransaction {
  id: string;
  issuedAt: string;
  source: TransactionSource;
  type: VirtualTransactionType;
  status: VirtualTransactionStatus;
  amount: TransactionAmount & { currency: 'Robux' };
  product?: RelatedProduct;
  thumbnail?: TransactionThumbnailTarget;
  location?: TransactionLocation;
  walletPayout?: WalletPayout;
}

export interface AmountRange {
  key: string;
  minimumInclusive: string;
  maximumInclusive?: string;
}

/**
 * UI-agnostic state shared by future wallet and Robux views. Labels and
 * translated copy intentionally live outside this domain contract.
 */
export interface WalletFilterState {
  transactionIds: string[];
  payoutStatus: PayoutStatusFilter;
  /** Wallet transaction IDs entered under the Robux "Paid" payout option. */
  payoutWalletTransactionIds: string[];
  source: TransactionSourceFilter;
  sourceIds: string[];
  amountRangeKeys: string[];
  fiatStatuses: FiatTransactionStatus[];
  virtualStatuses: VirtualTransactionStatus[];
  fiatMovementTypes: FiatMovementType[];
  earningsSources: EarningsSource[];
  virtualTransactionTypes: VirtualTransactionType[];
  /** Robux "Refunds" type. Transaction history has no refund type to query yet. */
  virtualRefunds: boolean;
  /** Wallet "Ad spending" type. Transaction history has no wallet ad spend type to query. */
  fiatAdSpending: boolean;
}

export type TransactionTypeFlag = 'virtualRefunds' | 'fiatAdSpending';

export const EMPTY_WALLET_FILTER_STATE: WalletFilterState = {
  transactionIds: [],
  payoutStatus: 'all',
  payoutWalletTransactionIds: [],
  source: 'all',
  sourceIds: [],
  amountRangeKeys: [],
  fiatStatuses: [],
  virtualStatuses: [],
  fiatMovementTypes: [],
  earningsSources: [],
  virtualTransactionTypes: [],
  virtualRefunds: false,
  fiatAdSpending: false,
};
