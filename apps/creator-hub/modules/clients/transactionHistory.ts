import { TransactionHistoryApi } from '@rbx/client-transaction-history-api/v1';
import type {
  FiatTransactionDetail,
  FiatTransactionTotalsResponse,
  HolderType,
  ListRecentFiatTransactionsResponse,
  SearchFiatPayoutSourcesResponse,
  SearchFiatTransactionsResponse,
  SearchVirtualTransactionsResponse,
  TransactionExportJob,
  TransactionHistoryCreateTransactionExportRequest,
  TransactionHistoryGetFiatTransactionTotalsRequest,
  TransactionHistoryGetVirtualTransactionTotalsRequest,
  TransactionHistoryListRecentFiatTransactionsRequest,
  TransactionHistoryListVirtualTransactionsByFiatTransactionRequest,
  TransactionHistorySearchFiatTransactionsRequest,
  TransactionHistorySearchVirtualTransactionsRequest,
  VirtualTransactionDetail,
  VirtualTransactionTotalsResponse,
  WalletPayoutEarningsSummary,
} from '@rbx/client-transaction-history-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('transaction-history-api', 'bedev2', {
  enableBoundAuthToken: true,
});
let transactionHistoryClient: TransactionHistoryApi | undefined;
const getTransactionHistoryClient = (): TransactionHistoryApi => {
  transactionHistoryClient ??= new TransactionHistoryApi(configuration);
  return transactionHistoryClient;
};

export interface TransactionHolder {
  holderType: HolderType;
  holderId: string;
  acceptLanguage?: string;
}

export interface SearchVirtualTransactionsParams extends TransactionHolder {
  request: TransactionHistorySearchVirtualTransactionsRequest;
}

export interface SearchFiatTransactionsParams extends TransactionHolder {
  request: TransactionHistorySearchFiatTransactionsRequest;
}

export interface ListRecentFiatTransactionsParams extends TransactionHolder {
  request: TransactionHistoryListRecentFiatTransactionsRequest;
}

export interface ListVirtualTransactionsByFiatParams extends TransactionHolder {
  transactionId: string;
  request: TransactionHistoryListVirtualTransactionsByFiatTransactionRequest;
}

export interface GetTransactionDetailParams extends TransactionHolder {
  transactionId: string;
  asOfTime?: Date;
  /** The row's issuedAt from search. Lets the API skip most of a large holder's history. */
  issuedAt?: Date;
}

export interface GetFiatTransactionTotalsParams extends TransactionHolder {
  request: TransactionHistoryGetFiatTransactionTotalsRequest;
}

export interface GetVirtualTransactionTotalsParams extends TransactionHolder {
  request: TransactionHistoryGetVirtualTransactionTotalsRequest;
}

export interface CreateTransactionExportParams extends TransactionHolder {
  idempotencyKey: string;
  request: TransactionHistoryCreateTransactionExportRequest;
}

/** Stable CSV schema accepted by CreateTransactionExport. */
export const TransactionExportSchemaVersion = 1;

const requestInit = (signal: AbortSignal | undefined): RequestInit | undefined =>
  signal === undefined ? undefined : { signal };

export const createTransactionExport = async ({
  holderType,
  holderId,
  acceptLanguage,
  idempotencyKey,
  request,
}: CreateTransactionExportParams): Promise<TransactionExportJob> =>
  getTransactionHistoryClient().transactionHistoryCreateTransactionExport({
    holderType,
    holderId,
    acceptLanguage,
    idempotencyKey,
    transactionHistoryCreateTransactionExportRequest: {
      ...request,
      schemaVersion: request.schemaVersion ?? TransactionExportSchemaVersion,
    },
  });

export const searchVirtualTransactions = async (
  { holderType, holderId, acceptLanguage, request }: SearchVirtualTransactionsParams,
  signal?: AbortSignal,
): Promise<SearchVirtualTransactionsResponse> =>
  getTransactionHistoryClient().transactionHistorySearchVirtualTransactions(
    {
      holderType,
      holderId,
      acceptLanguage,
      transactionHistorySearchVirtualTransactionsRequest: request,
    },
    requestInit(signal),
  );

export const searchFiatTransactions = async (
  { holderType, holderId, acceptLanguage, request }: SearchFiatTransactionsParams,
  signal?: AbortSignal,
): Promise<SearchFiatTransactionsResponse> =>
  getTransactionHistoryClient().transactionHistorySearchFiatTransactions(
    {
      holderType,
      holderId,
      acceptLanguage,
      transactionHistorySearchFiatTransactionsRequest: request,
    },
    requestInit(signal),
  );

export const listRecentFiatTransactions = async (
  { holderType, holderId, acceptLanguage, request }: ListRecentFiatTransactionsParams,
  signal?: AbortSignal,
): Promise<ListRecentFiatTransactionsResponse> =>
  getTransactionHistoryClient().transactionHistoryListRecentFiatTransactions(
    {
      holderType,
      holderId,
      acceptLanguage,
      transactionHistoryListRecentFiatTransactionsRequest: request,
    },
    requestInit(signal),
  );

export const listVirtualTransactionsByFiat = async (
  {
    holderType,
    holderId,
    acceptLanguage,
    transactionId,
    request,
  }: ListVirtualTransactionsByFiatParams,
  signal?: AbortSignal,
): Promise<SearchFiatPayoutSourcesResponse> =>
  getTransactionHistoryClient().transactionHistoryListVirtualTransactionsByFiatTransaction(
    {
      holderType,
      holderId,
      acceptLanguage,
      transactionId,
      transactionHistoryListVirtualTransactionsByFiatTransactionRequest: request,
    },
    requestInit(signal),
  );

export const getVirtualTransactionDetail = async (
  {
    holderType,
    holderId,
    acceptLanguage,
    transactionId,
    asOfTime,
    issuedAt,
  }: GetTransactionDetailParams,
  signal?: AbortSignal,
): Promise<VirtualTransactionDetail> =>
  getTransactionHistoryClient().transactionHistoryGetVirtualTransactionDetails(
    { holderType, holderId, acceptLanguage, transactionId, asOfTime, issuedAt },
    requestInit(signal),
  );

export const getFiatTransactionDetail = async (
  { holderType, holderId, acceptLanguage, transactionId }: GetTransactionDetailParams,
  signal?: AbortSignal,
): Promise<FiatTransactionDetail> =>
  getTransactionHistoryClient().transactionHistoryGetFiatTransactionDetails(
    { holderType, holderId, acceptLanguage, transactionId },
    requestInit(signal),
  );

export const getWalletPayoutEarningsSummary = async (
  { holderType, holderId, transactionId }: GetTransactionDetailParams,
  signal?: AbortSignal,
): Promise<WalletPayoutEarningsSummary> =>
  getTransactionHistoryClient().transactionHistoryGetWalletPayoutEarningsSummary(
    { holderType, holderId, transactionId },
    requestInit(signal),
  );

export const getFiatTransactionTotals = async (
  { holderType, holderId, request }: GetFiatTransactionTotalsParams,
  signal?: AbortSignal,
): Promise<FiatTransactionTotalsResponse> =>
  getTransactionHistoryClient().transactionHistoryGetFiatTransactionTotals(
    {
      holderType,
      holderId,
      transactionHistoryGetFiatTransactionTotalsRequest: request,
    },
    requestInit(signal),
  );

export const getVirtualTransactionTotals = async (
  { holderType, holderId, request }: GetVirtualTransactionTotalsParams,
  signal?: AbortSignal,
): Promise<VirtualTransactionTotalsResponse> =>
  getTransactionHistoryClient().transactionHistoryGetVirtualTransactionTotals(
    {
      holderType,
      holderId,
      transactionHistoryGetVirtualTransactionTotalsRequest: request,
    },
    requestInit(signal),
  );
