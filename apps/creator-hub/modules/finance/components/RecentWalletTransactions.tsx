import { type FC, useCallback, useMemo } from 'react';
import NextLink from 'next/link';
import { HolderType } from '@rbx/client-transaction-history-api/v1';
import { Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useInfiniteSearchFiatTransactions } from '@modules/react-query/transactionHistory/transactionHistoryQueries';
import TransactionsEmptyState, {
  TransactionsErrorState,
  TransactionsLoadingState,
} from '@modules/transactions-v2/components/shared/TransactionsEmptyState';
import WalletTransactionsTable from '@modules/transactions-v2/components/wallet/WalletTransactionsTable';
import useBeneficiaryNicknames from '@modules/transactions-v2/hooks/useBeneficiaryNicknames';
import { EMPTY_WALLET_FILTER_STATE } from '@modules/transactions-v2/types';
import type {
  FiatTransaction,
  TransactionDateRange,
  TransactionSortOrder,
} from '@modules/transactions-v2/types';
import {
  applyBeneficiaryNickname,
  mapFiatTransactions,
} from '@modules/transactions-v2/utils/transactionHistoryMapper';
import { buildFiatTransactionQuery } from '@modules/transactions-v2/utils/transactionHistoryQuery';
import { WalletAmountRanges } from '@modules/transactions-v2/utils/walletFilterConfig';

const RECENT_TRANSACTION_LIMIT = 10;
const ALL_TIME_RANGE: TransactionDateRange = { start: null, end: null };
const RECENT_SORT_ORDER: TransactionSortOrder = 'date_desc';
const TRANSACTIONS_HREF = '/dashboard/transactions';

type RecentWalletTransactionsProps = {
  groupId?: string;
};

const RecentWalletTransactions: FC<RecentWalletTransactionsProps> = ({ groupId }) => {
  const { user } = useAuthentication();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const holderType = groupId ? HolderType.Group : HolderType.User;
  const holderId = groupId ?? String(user?.id ?? '');
  const query = useMemo(
    () =>
      buildFiatTransactionQuery(
        EMPTY_WALLET_FILTER_STATE,
        ALL_TIME_RANGE,
        RECENT_SORT_ORDER,
        WalletAmountRanges,
      ),
    [],
  );
  const searchParams = useMemo(
    () => ({
      holderType,
      holderId,
      request: { query, page: { limit: RECENT_TRANSACTION_LIMIT } },
    }),
    [holderId, holderType, query],
  );
  const search = useInfiniteSearchFiatTransactions(searchParams, { enabled: holderId.length > 0 });
  const beneficiaryNicknames = useBeneficiaryNicknames({ holderType, holderId, enabled: true });
  const nicknamesPending = beneficiaryNicknames.isLoading;
  const transactions = useMemo(
    () =>
      mapFiatTransactions(search.data?.pages[0]?.transactions).map((transaction) =>
        applyBeneficiaryNickname(transaction, beneficiaryNicknames.data, nicknamesPending),
      ),
    [beneficiaryNicknames.data, nicknamesPending, search.data?.pages],
  );
  const groupQuery = groupId ? `&groupId=${encodeURIComponent(groupId)}` : '';
  const walletTransactionsHref = `${TRANSACTIONS_HREF}?tab=wallet${groupQuery}`;
  const getRelatedRobuxHref = useCallback(
    ({ id }: FiatTransaction) =>
      `${TRANSACTIONS_HREF}?tab=robux&walletTransactionId=${encodeURIComponent(id)}${groupQuery}`,
    [groupQuery],
  );
  const retry = useCallback(() => {
    search.refetch().catch(() => undefined);
  }, [search]);

  if (search.isLoading) {
    return (
      <TransactionsLoadingState
        label={tPendingTranslation(
          'Loading wallet transactions',
          'Wallet transaction search loading label',
          translationKey('Loading.Transactions', TranslationNamespace.Wallet),
        )}
      />
    );
  }

  if (search.isError) {
    return (
      <TransactionsErrorState
        message={tPendingTranslation(
          'Wallet transactions could not be loaded.',
          'Wallet transaction search request error',
          translationKey('Error.TransactionSearch', TranslationNamespace.Wallet),
        )}
        retryLabel={tPendingTranslation(
          'Try again',
          'Retry a wallet transaction request',
          translationKey('Action.RetryTransactionSearch', TranslationNamespace.Wallet),
        )}
        onRetry={retry}
      />
    );
  }

  if (transactions.length === 0) {
    return (
      <TransactionsEmptyState
        message={tPendingTranslation(
          'Wallet transactions will appear here.',
          'Empty wallet transaction history',
          translationKey('Empty.NoTransactions', TranslationNamespace.Wallet),
        )}
      />
    );
  }

  return (
    <WalletTransactionsTable
      transactions={transactions}
      getRelatedVirtualHref={getRelatedRobuxHref}
      footer={
        <Link asChild color='Emphasis' underline='none'>
          <NextLink
            href={walletTransactionsHref}
            className='flex height-1800 width-full items-center justify-center text-label-medium stroke-default [border-top-style:solid] [border-top-width:1px]'>
            {tPendingTranslation(
              'View all transactions',
              'Link at the bottom of the finance overview recent-transactions table that opens the full transactions page',
              translationKey('Action.ViewAllTransactions', TranslationNamespace.Wallet),
            )}
          </NextLink>
        </Link>
      }
    />
  );
};

export default withTranslation(RecentWalletTransactions, [TranslationNamespace.Wallet]);
