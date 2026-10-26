import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import ageVerificationClient from '@modules/clients/ageVerification';
import marketplaceSalesClient from '@modules/clients/marketplacesales';
import premiumfeaturesClient from '@modules/clients/premiumfeatures';
import subscriptionsClient, { ProductType } from '@modules/clients/subscriptions';
import usersClient from '@modules/clients/users';
import VerificationMetadataContext from './VerificationMetadataContext';

const VerificationMetadataProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const { status, user } = useAuthentication();
  const userId = status === 'success' ? user?.id : undefined;

  const { data: creationAccessMetadata } = useQuery({
    queryKey: ['creations', 'creationAccess', userId],
    queryFn: () => marketplaceSalesClient.checkCreationAccess(),
    enabled: userId != null,
  });

  const { data: verifiedAgeData } = useQuery({
    queryKey: ['creations', 'verifiedAge', userId],
    queryFn: () => ageVerificationClient.isUserAgeVerified(),
    enabled: userId != null,
  });

  const { data: ageBracket } = useQuery({
    queryKey: ['creations', 'ageBracket', userId],
    queryFn: () => usersClient.getAgeBracket(),
    enabled: userId != null,
  });

  const { data: userSubscription } = useQuery({
    queryKey: ['creations', 'userSubscription', userId],
    queryFn: userId != null ? () => premiumfeaturesClient.getUserSubscription(userId) : skipToken,
  });

  const { data: blackbirdSubscription } = useQuery({
    queryKey: ['creations', 'blackbirdSubscription', userId],
    queryFn: async () => {
      const response = await subscriptionsClient.listSubscriptions({
        productType: ProductType.Blackbird,
        expirationTimestampMsStart: Date.now(),
        resultsPerPage: 1,
      });
      return response?.subscriptions?.[0] ?? undefined;
    },
    enabled: userId != null,
  });

  const providerValue = useMemo(
    () => ({
      ageBracket,
      verifiedAgeData,
      creationAccessMetadata,
      userSubscription,
      blackbirdSubscription,
    }),
    [ageBracket, verifiedAgeData, creationAccessMetadata, userSubscription, blackbirdSubscription],
  );

  return (
    <VerificationMetadataContext.Provider value={providerValue}>
      {children}
    </VerificationMetadataContext.Provider>
  );
};

export default VerificationMetadataProvider;
