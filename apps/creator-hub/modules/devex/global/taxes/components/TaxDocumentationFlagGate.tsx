import type { FC, PropsWithChildren } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import { isWalletOverviewTaxReturn } from '@modules/creator-wallets/consts/walletSetupNavigation';
import { useOnboardingState } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import {
  getOnboardingStatus,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useTaxDocumentationAccess } from '../hooks/useTaxDocumentationAccess';
import TaxesLoading from './TaxesLoading';

type AccessGateProps = PropsWithChildren<{ canAccess: boolean; isLoading: boolean }>;

const AccessGate: FC<AccessGateProps> = ({ canAccess, isLoading, children }) => {
  if (isLoading) {
    return <TaxesLoading />;
  }

  if (!canAccess) {
    return <PageNotFound />;
  }

  return <>{children}</>;
};

/** Creators finishing Roblox Wallet setup may add tax information before they have DevExed. */
const WalletSetupTaxAccessGate: FC<PropsWithChildren> = ({ children }) => {
  const { canAccessTaxDocumentation, isLoading } = useTaxDocumentationAccess();
  const { ready: isWalletFlagReady, value: isWalletFlagEnabled } = useFlag(newCreatorWallets);
  const onboardingState = useOnboardingState(undefined, {
    enabled: isWalletFlagReady && isWalletFlagEnabled,
  });
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const hasOpenWallet = isWalletFlagEnabled === true && isWalletAccountOpen(onboardingStatus);
  const isWalletLoading = !isWalletFlagReady || (isWalletFlagEnabled && onboardingState.isLoading);

  return (
    <AccessGate
      canAccess={hasOpenWallet || canAccessTaxDocumentation}
      isLoading={!hasOpenWallet && (isWalletLoading || isLoading)}>
      {children}
    </AccessGate>
  );
};

const DevexTaxAccessGate: FC<PropsWithChildren> = ({ children }) => {
  const { canAccessTaxDocumentation, isLoading } = useTaxDocumentationAccess();

  return (
    <AccessGate canAccess={canAccessTaxDocumentation} isLoading={isLoading}>
      {children}
    </AccessGate>
  );
};

const TaxDocumentationFlagGate: FC<PropsWithChildren> = ({ children }) => {
  const router = useRouter();
  const group = useCurrentGroup();

  if (group) {
    return <PageNotFound />;
  }

  if (process.env.buildTarget === 'global' && isWalletOverviewTaxReturn(router.query ?? {})) {
    return <WalletSetupTaxAccessGate>{children}</WalletSetupTaxAccessGate>;
  }

  return <DevexTaxAccessGate>{children}</DevexTaxAccessGate>;
};

export default TaxDocumentationFlagGate;
