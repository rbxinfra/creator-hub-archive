import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import type { RobloxGamesApiModelsResponsePlaceDetails } from '@rbx/client-games/v1';
import { AccountStatusEnum } from '@rbx/client-rights/v1';
import { useCurrentAccountContext } from '../components/AccountProvider';
import CreateSearchClaimContainer from '../rights/components/matches/CreateSearchClaim/CreateSearchClaimContainer';
import CreateSearchRemovalRequestContainer from '../rights/components/matches/CreateSearchRemovalRequestContainer';
import ExperiencesContainer from '../rights/components/matches/ExperiencesContainer';
import { useCart } from '../rights/components/matches/useCart';
import useScrollRef from '../rights/helpers/useScrollRef';
import { ACCOUNTS_HREF, CLAIMS_HREF } from '../rights/urls';

interface UnifiedExperienceMatchesTabProps {
  onWorkflowActiveChange: (isActive: boolean) => void;
}

const UnifiedExperienceMatchesTab = ({
  onWorkflowActiveChange,
}: UnifiedExperienceMatchesTabProps) => {
  const router = useRouter();
  const { account, features } = useCurrentAccountContext();
  const { scrollRef } = useScrollRef();
  const cart = useCart('experiences');
  const [isCreatingRemoval, setIsCreatingRemoval] = useState(false);
  const [originalContent, setOriginalContent] =
    useState<RobloxGamesApiModelsResponsePlaceDetails | null>(null);

  useEffect(
    () => () => {
      onWorkflowActiveChange(false);
    },
    [onWorkflowActiveChange],
  );

  const handleWorkflowActiveChange = useCallback(
    (isActive: boolean) => {
      scrollRef?.scrollTo(0, 0);
      setIsCreatingRemoval(isActive);
      onWorkflowActiveChange(isActive);
    },
    [onWorkflowActiveChange, scrollRef],
  );
  const handleSubmit = useCallback(() => {
    handleWorkflowActiveChange(true);
  }, [handleWorkflowActiveChange]);
  const handleBack = useCallback(() => {
    handleWorkflowActiveChange(false);
  }, [handleWorkflowActiveChange]);
  const handleSuccess = useCallback(() => {
    cart.clear();
    handleWorkflowActiveChange(false);
    void router.push(features?.enableClaimsAndDisputes ? CLAIMS_HREF : ACCOUNTS_HREF);
  }, [cart, features?.enableClaimsAndDisputes, handleWorkflowActiveChange, router]);

  if (account?.status !== AccountStatusEnum.Verified) {
    return null;
  }

  const creationContainer = features?.enableClaimsAndDisputes ? (
    <CreateSearchClaimContainer
      onBack={handleBack}
      onSuccess={handleSuccess}
      cart={cart}
      originalContent={originalContent}
      isExperienceSearch
    />
  ) : (
    <CreateSearchRemovalRequestContainer
      onBack={handleBack}
      onSuccess={handleSuccess}
      cart={cart}
      originalContent={originalContent}
      isExperienceSearch
    />
  );

  return (
    <>
      <div className={isCreatingRemoval ? undefined : 'hidden'}>{creationContainer}</div>
      <div className={isCreatingRemoval ? 'hidden' : undefined}>
        <ExperiencesContainer
          onSubmit={handleSubmit}
          account={account}
          setOriginalContent={setOriginalContent}
          cart={cart}
          isClaimsAndDisputesEnabled={features?.enableClaimsAndDisputes}
        />
      </div>
    </>
  );
};

export default UnifiedExperienceMatchesTab;
