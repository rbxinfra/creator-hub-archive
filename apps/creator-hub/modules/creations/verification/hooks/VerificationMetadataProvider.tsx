import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import {
  useAgeBracketQuery,
  useBlackbirdSubscriptionQuery,
  useUserSubscriptionQuery,
  useVerifiedAgeQuery,
} from './useVerificationMetadataQueries';
import VerificationMetadataContext from './VerificationMetadataContext';

const VerificationMetadataProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const { status, user } = useAuthentication();
  const userId = status === 'success' ? user?.id : undefined;

  const { data: verifiedAgeData } = useVerifiedAgeQuery(userId);
  const { data: ageBracket } = useAgeBracketQuery(userId);
  const { data: userSubscription, isSuccess: isUserSubscriptionLoaded } =
    useUserSubscriptionQuery(userId);
  const { data: blackbirdSubscription, isSuccess: isBlackbirdSubscriptionLoaded } =
    useBlackbirdSubscriptionQuery(userId);
  const isSubscriptionStatusLoaded = isUserSubscriptionLoaded && isBlackbirdSubscriptionLoaded;

  const providerValue = useMemo(
    () => ({
      ageBracket,
      verifiedAgeData,
      userSubscription: userSubscription ?? undefined,
      blackbirdSubscription: blackbirdSubscription ?? undefined,
      isSubscriptionStatusLoaded,
    }),
    [
      ageBracket,
      verifiedAgeData,
      userSubscription,
      blackbirdSubscription,
      isSubscriptionStatusLoaded,
    ],
  );

  return (
    <VerificationMetadataContext.Provider value={providerValue}>
      {children}
    </VerificationMetadataContext.Provider>
  );
};

export default VerificationMetadataProvider;
