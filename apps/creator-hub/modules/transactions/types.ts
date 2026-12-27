import type { ReactElement, ReactNode } from 'react';

export enum TransactionTab {
  Wallet = 'wallet',
  Robux = 'robux',
  External = 'external',
  CreatorStore = 'store',
  PaidAccess = 'paidAccess',
  Virtual = 'virtual',
  AudienceReach = 'audienceReach',
  Legacy = 'Redirect',
}

type TransactionTabBase = {
  key: TransactionTab;
  icon?: ReactElement;
};

export type TransactionTabType = TransactionTabBase &
  ({ translationKey: string } | { label: ReactNode });
