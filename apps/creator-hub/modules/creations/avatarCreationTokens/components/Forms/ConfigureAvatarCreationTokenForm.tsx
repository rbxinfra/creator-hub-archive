import type { FC } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { Divider } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import { Asset } from '@modules/miscellaneous/common';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { PageNotFound } from '@modules/miscellaneous/error';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import {
  useGetPricingPolicy,
  useGetTokenDetails,
  useUpdateAvatarCreationToken,
} from '@modules/react-query/openCloudAvatarCreationTokens/openCloudAvatarCreationTokensQueries';
import type { AvatarCreationTokenPricingPolicy } from '@modules/react-query/openCloudAvatarCreationTokens/openCloudAvatarCreationTokensRequests';
import type { BundleType } from '../../../avatarItem/constants/avatarItemConstants';
import useEnabledIecItemTypes from '../../../common/hooks/useEnabledIecItemTypes';
import { translateBundleTypeToBundleTypeString } from '../../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';
import type {
  TAvatarCreationTokenDisplayInformation,
  TAvatarCreationTokenSaleInformation,
} from '../../constants/AvatarCreationTokenConstants';
import { defaultPricingPolicy } from '../../constants/AvatarCreationTokenConstants';
import {
  ConvertOcToTokenData,
  makeGetTokenDetailsRequest,
  MakeGetPricingPolicyRequest,
  MakeUpdateAvatarCreationTokenRequest,
  validateForm,
} from '../../utils/formHelpers';
import CancelButtonComponent from '../CancelButtonComponent';
import DisplayInformationComponent from '../DisplayInformationComponent';
import ErrorToast from '../ErrorToast';
import PublishingDisclaimerComponent from '../PublishingDisclaimerComponent';
import SaleInformationComponent from '../SaleInformationComponent';
import SubmitButtonComponent from '../SubmitButtonComponent';
import TokenIdComponent from '../TokenIdComponent';

export type TConfigureAvatarCreationTokenFormProps = {
  tokenId: string;
};

const ConfigureAvatarCreationTokenForm: FC<
  React.PropsWithChildren<TConfigureAvatarCreationTokenFormProps>
> = ({ tokenId }) => {
  const router = useRouter();
  const { translate } = useTranslation();
  const { user } = useAuthentication();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { data: collectiblesMetadata, isPending: isMetadataPending } =
    useGetMetadata(itemconfigurationClient);
  const { enabledItemTypes, enabledItemTypesMetadata } = useEnabledIecItemTypes();
  const [displayInformation, setDisplayInformation] =
    useState<TAvatarCreationTokenDisplayInformation>({
      name: '',
      description: '',
      itemType: null,
      makeupAssetTypes: [],
    });
  const [saleInformation, setSaleInformation] = useState<TAvatarCreationTokenSaleInformation>({
    priceOffset: undefined,
    minimumPrice: undefined,
  });

  const { id } = router.query;
  const returnToMonetizationAvatarCreationTokens = useCallback(() => {
    window.open(dashboard.getMonetizationAvatarCreationTokensUrl(Number(id)), '_self');
  }, [id]);

  const getTokenDetailsRequest = useMemo(
    () => makeGetTokenDetailsRequest(typeof id === 'string' ? id : '', tokenId),
    [id, tokenId],
  );
  const { mutateAsync: getTokenDetailsAsync } = useGetTokenDetails(getTokenDetailsRequest);

  const formValid = validateForm({ displayInformation, saleInformation });

  const { mutateAsync: getPricingPolicyAsync } = useGetPricingPolicy();
  const [PricingPolicy, setPricingPolicy] =
    useState<AvatarCreationTokenPricingPolicy>(defaultPricingPolicy);
  const [failedToLoad, setFailedToLoad] = useState(false);
  useEffect(() => {
    async function populateTokenData() {
      if (router.isReady) {
        try {
          const tokenDetails = await getTokenDetailsAsync();
          const tokenData = ConvertOcToTokenData(tokenDetails);
          setDisplayInformation(tokenData.displayInformation);
          setSaleInformation(tokenData.saleInformation);
          const pricingPolicies = await getPricingPolicyAsync(
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by `router.isReady && id` upstream
            MakeGetPricingPolicyRequest(id as string),
          );
          const bundlePolicyMap = pricingPolicies.bundlePricingPolicyMap;
          const assetPolicyMap = pricingPolicies.assetPricingPolicyMap;
          const policyMap = { ...bundlePolicyMap, ...assetPolicyMap };

          // oxlint-disable-next-line typescript/no-non-null-assertion -- preserve master's contract that itemType is set on a fetched token
          let itemType = tokenData.displayInformation.itemType!.toString();

          if (itemType === 'TShirtAccessory') {
            itemType = 'TshirtAccessory';
          }

          // If it's a bundle type, convert the number to the string (e.g. 1 -> 'Body')
          // since PricingPolicy expects it as 'Body'
          if (
            tokenData.displayInformation.itemType &&
            !(tokenData.displayInformation.itemType in Asset)
          ) {
            itemType = translateBundleTypeToBundleTypeString(
              // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- discriminated by `!(itemType in Asset)` so it is a BundleType
              tokenData.displayInformation.itemType as BundleType,
            );
          }
          setPricingPolicy(policyMap[itemType]);
        } catch {
          setFailedToLoad(true);
        }
      }
    }
    // oxlint-disable-next-line typescript/no-floating-promises -- effects can't be async; preserve master form
    populateTokenData();
  }, [id, getTokenDetailsAsync, router.isReady, getPricingPolicyAsync]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { mutateAsync: updateAvatarCreationToken } = useUpdateAvatarCreationToken();
  const onSubmit = useCallback(async () => {
    const request = MakeUpdateAvatarCreationTokenRequest(
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by `router.isReady && id` upstream
      id as string,
      tokenId,
      {
        displayInformation,
        saleInformation,
      },
    );
    setSubmitting(true);
    const errorKey = await updateAvatarCreationToken(request);
    setSubmitting(false);
    if (errorKey !== undefined) {
      setSubmitError(errorKey);
      unifiedLogger.logErrorEvent({
        eventName: 'oc_avatar_creation_token_error',
        parameters: {
          userId: user?.id.toString() ?? 'undefinedId',
          operation: 'UpdateAvatarCreationToken',
          errorCode: errorKey,
          errorMessage: translate(errorKey),
        },
      });
      return;
    }

    window.open(dashboard.getMonetizationAvatarCreationTokensUrl(Number(id)), '_self');
  }, [
    id,
    tokenId,
    displayInformation,
    saleInformation,
    updateAvatarCreationToken,
    unifiedLogger,
    user,
    translate,
  ]);

  function handleSubmitButtonClick() {
    // oxlint-disable-next-line typescript/no-floating-promises -- preserve master form
    onSubmit();
  }

  if (isMetadataPending) {
    return <ProgressCircleLoader />;
  }

  if (
    collectiblesMetadata === undefined ||
    ('isAvatarCreationTokensUIEnabled' in collectiblesMetadata &&
      !collectiblesMetadata.isAvatarCreationTokensUIEnabled)
  ) {
    return <PageNotFound />;
  }

  if (failedToLoad) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={() => router.reload()}
      />
    );
  }

  return (
    <div className='flex flex-col width-full xlarge:[max-width:calc(10/12*100%)]'>
      <h1 className='text-heading-large content-emphasis margin-none margin-bottom-large'>
        {translate('Heading.Configure')}
      </h1>
      <DisplayInformationComponent
        value={displayInformation}
        onChange={(e) => setDisplayInformation(e)}
        isItemTypeDisabled
        enabledItemTypes={enabledItemTypes}
        enabledItemTypesMetadata={enabledItemTypesMetadata}
      />
      <TokenIdComponent tokenId={tokenId} />
      <Divider className='margin-y-medium margin-x-none' />
      <SaleInformationComponent
        value={saleInformation}
        onChange={(e) => setSaleInformation(e)}
        priceFloor={
          PricingPolicy.priceFloorRobux !== undefined
            ? // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- OpenCloud returns Robux fields as strings on the wire despite typed as `number`
              Number(PricingPolicy.priceFloorRobux)
            : 0
        }
        itemType={displayInformation.itemType}
        enabledItemTypesMetadata={enabledItemTypesMetadata}
      />
      <Divider className='margin-y-medium margin-x-none' />
      <div className='flex wrap gap-medium [margin-top:30px]'>
        <CancelButtonComponent
          clickFunction={returnToMonetizationAvatarCreationTokens}
          disabled={submitting}
          loading={false}
        />
        <SubmitButtonComponent
          clickFunction={() => handleSubmitButtonClick()}
          disabled={!formValid}
          loading={submitting}
        />
      </div>
      <PublishingDisclaimerComponent />
      {submitError !== null ? (
        <ErrorToast
          TitleKey='Message.SavingUnsuccessful'
          ErrorMessagePrefixKey='Message.SaveErrorMsgPrefix'
          ErrorMessageKey={submitError}
          onClose={() => setSubmitError(null)}
        />
      ) : null}
    </div>
  );
};

export default withTranslation(ConfigureAvatarCreationTokenForm, [
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Error,
  TranslationNamespace.Navigation,
]);
