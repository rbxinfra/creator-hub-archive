import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isRevenueShareAgreementsEnabled = defineFlag({
    namespace: 'creator-business',
    name: 'isRevenueShareAgreementsEnabled',
    defaultValue: false,
  });
export const enableVirtualTransactionsTab = defineFlag({
    namespace: 'creator-business',
    name: 'enableVirtualTransactionsTab',
    defaultValue: true,
  });
export const newCreatorWallets = defineFlag({
    namespace: 'creator-business',
    name: 'newCreatorWallets',
    defaultValue: false,
  });
export const walletOpenInBrowserAndroid = defineFlag({
    namespace: 'creator-business',
    name: 'walletOpenInBrowserAndroid',
    defaultValue: false,
  });
export const walletOpenInBrowserIos = defineFlag({
    namespace: 'creator-business',
    name: 'walletOpenInBrowserIos',
    defaultValue: false,
  });
export const newTransactionsFlag = defineFlag({
    namespace: 'creator-business',
    name: 'newTransactionsFlag',
    defaultValue: false,
  });
