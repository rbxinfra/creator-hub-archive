import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Router, { useRouter } from 'next/router';
import { uuidService } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { Divider } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { enableBulkMakeupTokenCreation } from '@generated/flags/avatarMarketplace';
import { useAuthentication } from '@modules/authentication/providers';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import type { Asset } from '@modules/miscellaneous/common';
import { PageNotFound } from '@modules/miscellaneous/error';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import useAppBreadcrumbsData from '@modules/navigation/layout/hooks/useAppBreadcrumbsData';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import {
  useCreateAvatarCreationToken,
  useGetPricingPolicy,
} from '@modules/react-query/openCloudAvatarCreationTokens';
import type { AvatarCreationTokenPricingPolicy } from '@modules/react-query/openCloudAvatarCreationTokens/openCloudAvatarCreationTokensRequests';
import type { BundleType } from '../../../avatarItem/constants/avatarItemConstants';
import useEnabledIecItemTypes from '../../../common/hooks/useEnabledIecItemTypes';
import { translateBundleTypeToBundleTypeString } from '../../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';
import type {
  TAvatarCreationTokenDisplayInformation,
  TAvatarCreationTokenItemTypeSaleInformation,
  TAvatarCreationTokenSaleInformation,
  TItemTypePricing,
} from '../../constants/AvatarCreationTokenConstants';
import { defaultPricingPolicy, MakeupGroup } from '../../constants/AvatarCreationTokenConstants';
import {
  getEnabledMakeupTypes,
  getItemTypesToCreate,
  getNameMaxLength,
  getSaleInformationForItemType,
  getTokenNameForItemType,
  isBundleType,
  MakeCreateAvatarCreationTokenRequest,
  MakeGetPricingPolicyRequest,
  validateForm,
} from '../../utils/formHelpers';
import CancelButtonComponent from '../CancelButtonComponent';
import CreationAdvanceComponent from '../CreationAdvanceComponent';
import DisplayInformationComponent from '../DisplayInformationComponent';
import ErrorToast from '../ErrorToast';
import ItemTypePriceConfiguration from '../ItemTypePriceConfiguration';
import MakeupTypeSelector from '../MakeupTypeSelector';
import PublishingDisclaimerComponent from '../PublishingDisclaimerComponent';
import SaleInformationComponent from '../SaleInformationComponent';
import SubmitButtonComponent from '../SubmitButtonComponent';

const CreateAvatarCreationTokenForm: FC<object> = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { translate } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { enabledItemTypes, enabledItemTypesMetadata } = useEnabledIecItemTypes();
  const { value: makeupTokensFlagValue } = useFlag(enableBulkMakeupTokenCreation);
  const isMakeupTokensEnabled = makeupTokensFlagValue ?? false;

  const idempotencyKeyParamName = 'idempotencyKey';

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
  const routerReady = router.isReady;

  const [PricingPolicyMap, setPricingPolicyMap] = useState<{
    [key: string]: AvatarCreationTokenPricingPolicy;
  }>({});
  const { mutateAsync: getPricingPolicyAsync } = useGetPricingPolicy();
  useEffect(() => {
    async function populatePricingPolicyDictionary() {
      if (router.isReady) {
        const pricingPolicies = await getPricingPolicyAsync(
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by `router.isReady` upstream
          MakeGetPricingPolicyRequest(id as string),
        );
        const bundlePolicyMap = pricingPolicies.bundlePricingPolicyMap;
        const assetPolicyMap = pricingPolicies.assetPricingPolicyMap;
        const policyMap = { ...bundlePolicyMap, ...assetPolicyMap };
        setPricingPolicyMap(policyMap);
      }
    }
    // oxlint-disable-next-line typescript/no-floating-promises -- effects can't be async; preserve master form
    populatePricingPolicyDictionary();
  }, [getPricingPolicyAsync, id, router]);

  const getPricingPolicyForItemType = useCallback(
    (itemType: Asset | BundleType): AvatarCreationTokenPricingPolicy => {
      let policyKey = itemType.toString();

      if (policyKey === 'TShirtAccessory') {
        policyKey = 'TshirtAccessory';
      }

      // If it's a bundle type, convert the number to the string (e.g. 1 -> 'Body')
      // since PricingPolicy expects it as 'Body'
      if (isBundleType(itemType)) {
        policyKey = translateBundleTypeToBundleTypeString(itemType);
      }

      return PricingPolicyMap[policyKey] ?? defaultPricingPolicy;
    },
    [PricingPolicyMap],
  );

  const itemTypesToCreate = useMemo(
    () => getItemTypesToCreate(displayInformation),
    [displayInformation],
  );

  const getItemTypeDisplayName = useCallback(
    (itemType: Asset | BundleType) => translate(enabledItemTypesMetadata[itemType].displayName),
    [enabledItemTypesMetadata, translate],
  );

  /**
   * Tokens created in bulk are named after the item type they are for, so the
   * name the creator types has to leave room for the longest of those suffixes.
   */
  const maxNameLength = getNameMaxLength(
    displayInformation.itemType === MakeupGroup
      ? itemTypesToCreate.map((itemType) => getItemTypeDisplayName(itemType))
      : [],
  );

  const makeupTypeOptions = useMemo(
    () =>
      getEnabledMakeupTypes(enabledItemTypes).map((assetType) => ({
        assetType,
        displayName: getItemTypeDisplayName(assetType),
      })),
    [enabledItemTypes, getItemTypeDisplayName],
  );

  const handleMakeupAssetTypesChange = useCallback((makeupAssetTypes: Asset[]) => {
    setDisplayInformation((currentDisplayInformation) => ({
      ...currentDisplayInformation,
      makeupAssetTypes,
    }));
  }, []);

  const getTokenName = useCallback(
    (itemType: Asset | BundleType) =>
      displayInformation.itemType === MakeupGroup
        ? getTokenNameForItemType(displayInformation.name, getItemTypeDisplayName(itemType))
        : displayInformation.name,
    [displayInformation.itemType, displayInformation.name, getItemTypeDisplayName],
  );

  const formValid = validateForm({ displayInformation, saleInformation }, maxNameLength);

  const selectedPricingPolicies = useMemo(
    () => itemTypesToCreate.map((itemType) => getPricingPolicyForItemType(itemType)),
    [getPricingPolicyForItemType, itemTypesToCreate],
  );

  /**
   * Every item type carries its own dynamic floor, so each token is priced from
   * the floor of the type it is created for.
   */
  const itemTypePricing = useMemo<TItemTypePricing[]>(
    () =>
      itemTypesToCreate.map((itemType) => {
        const { priceFloorRobux } = getPricingPolicyForItemType(itemType);
        return {
          itemType,
          priceFloor:
            // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- OpenCloud returns Robux fields as strings on the wire despite typed as `number`
            priceFloorRobux !== undefined ? Number(priceFloorRobux) : undefined,
          ...getSaleInformationForItemType(saleInformation, itemType),
        };
      }),
    [getPricingPolicyForItemType, itemTypesToCreate, saleInformation],
  );

  const handleItemTypeSaleInformationChange = useCallback(
    (itemType: Asset | BundleType) =>
      (itemTypeSaleInformation: TAvatarCreationTokenItemTypeSaleInformation) => {
        setSaleInformation((currentSaleInformation) => ({
          ...currentSaleInformation,
          itemTypeOverrides: {
            ...currentSaleInformation.itemTypeOverrides,
            [String(itemType)]: itemTypeSaleInformation,
          },
        }));
      },
    [],
  );

  const renderItemTypePriceConfiguration = useCallback(
    (assetType: Asset) => {
      const pricing = itemTypePricing.find((entry) => entry.itemType === assetType);
      if (pricing === undefined) {
        return null;
      }

      return (
        <ItemTypePriceConfiguration
          itemType={assetType}
          displayName={getItemTypeDisplayName(assetType)}
          priceFloor={pricing.priceFloor}
          value={{ priceOffset: pricing.priceOffset, minimumPrice: pricing.minimumPrice }}
          onChange={handleItemTypeSaleInformationChange(assetType)}
        />
      );
    },
    [getItemTypeDisplayName, handleItemTypeSaleInformationChange, itemTypePricing],
  );

  const creationCosts = useMemo(() => {
    return selectedPricingPolicies.reduce(
      (totals, policy) => {
        // OpenCloud returns Robux fields as strings on the wire (the openapi-fetch
        // type says `number` but the runtime payload is string to avoid JS large-int
        // issues), so they are coerced before being added — otherwise 1500 + 750
        // renders as "1500750".
        return {
          creationAdvanceRobux:
            totals.creationAdvanceRobux +
            // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- typed as `number`, but the wire value is a string
            Number(policy.creationCosts?.creationAdvanceRobux ?? 0),
          creationFeeRobux:
            totals.creationFeeRobux +
            // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- typed as `number`, but the wire value is a string
            Number(policy.creationCosts?.creationFeeRobux ?? 0),
        };
      },
      { creationAdvanceRobux: 0, creationFeeRobux: 0 },
    );
  }, [selectedPricingPolicies]);

  /**
   * A key per item type, so a retry does not duplicate the tokens that already
   * succeeded. The server only accepts a UUID, so the single key the submit
   * carries cannot be suffixed with the item type to tell them apart.
   */
  const itemTypeIdempotencyKeys = useRef<Record<string, string>>({});
  const getItemTypeIdempotencyKey = useCallback((itemType: Asset | BundleType) => {
    const existingKey = itemTypeIdempotencyKeys.current[String(itemType)];
    if (existingKey !== undefined) {
      return existingKey;
    }

    const newKey = uuidService.generateRandomUuid();
    itemTypeIdempotencyKeys.current[String(itemType)] = newKey;
    return newKey;
  }, []);

  // Handle form submission.
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { user } = useAuthentication();
  const currentGroup = useAppBreadcrumbsData();
  const { mutateAsync: createAvatarCreationTokenAsync } = useCreateAvatarCreationToken();
  const handleSubmitButtonClick = useCallback(async () => {
    const data = { displayInformation, saleInformation };
    let curIdempotencyKey = searchParams.get(idempotencyKeyParamName);
    if (curIdempotencyKey === null) {
      const newIdempotencyKey = uuidService.generateRandomUuid();
      // oxlint-disable-next-line typescript/no-floating-promises -- preserve master form
      Router.push(`${pathname}/?${idempotencyKeyParamName}=${newIdempotencyKey}`, undefined, {
        shallow: true,
      });
      curIdempotencyKey = newIdempotencyKey;
    }
    setSubmitting(true);

    // One token per selected item type, each with its own key.
    for (const itemType of itemTypesToCreate) {
      const tokenIdempotencyKey =
        itemTypesToCreate.length > 1 ? getItemTypeIdempotencyKey(itemType) : curIdempotencyKey;
      // oxlint-disable-next-line oxc/no-await-in-loop -- sequential so a failure attributes to one item type and leaves the rest uncreated
      const request = await MakeCreateAvatarCreationTokenRequest(
        {
          ...data,
          displayInformation: { ...displayInformation, name: getTokenName(itemType) },
        },
        getPricingPolicyForItemType(itemType),
        // oxlint-disable-next-line typescript/no-non-null-assertion, typescript/no-unsafe-type-assertion -- guarded by `router.isReady && id` upstream
        id! as string,
        user?.id.toString() ?? '',
        currentGroup.currentItemGroupId,
        tokenIdempotencyKey,
        itemType,
      );
      // oxlint-disable-next-line oxc/no-await-in-loop -- sequential so a failure attributes to one item type and leaves the rest uncreated
      const errorKey = await createAvatarCreationTokenAsync(request);

      if (errorKey !== undefined) {
        setSubmitting(false);
        setSubmitError(errorKey);
        unifiedLogger.logErrorEvent({
          eventName: 'oc_avatar_creation_token_error',
          parameters: {
            userId: user?.id.toString() ?? 'undefinedId',
            operation: 'CreateAvatarCreationToken',
            errorCode: errorKey,
            errorMessage: translate(errorKey),
            itemType: itemType.toString(),
          },
        });
        // oxlint-disable-next-line typescript/no-floating-promises, typescript/no-unnecessary-template-expression -- preserve master form
        Router.push(`${pathname}`, undefined, { shallow: true });
        return;
      }
    }

    setSubmitting(false);
    window.open(dashboard.getMonetizationAvatarCreationTokensUrl(Number(id)), '_self');
  }, [
    displayInformation,
    saleInformation,
    searchParams,
    itemTypesToCreate,
    getPricingPolicyForItemType,
    getTokenName,
    getItemTypeIdempotencyKey,
    id,
    user?.id,
    currentGroup.currentItemGroupId,
    createAvatarCreationTokenAsync,
    pathname,
    unifiedLogger,
    translate,
  ]);

  function getCreationPrice() {
    return creationCosts.creationAdvanceRobux + creationCosts.creationFeeRobux;
  }

  const returnToMonetizationAvatarCreationTokens = useCallback(() => {
    window.open(dashboard.getMonetizationAvatarCreationTokensUrl(Number(id)), '_self');
  }, [id]);

  const { data: collectiblesMetadata } = useGetMetadata(itemconfigurationClient);
  if (
    collectiblesMetadata === undefined ||
    ('isAvatarCreationTokensUIEnabled' in collectiblesMetadata &&
      !collectiblesMetadata.isAvatarCreationTokensUIEnabled)
  ) {
    return <PageNotFound />;
  }

  if (!router.query.id) {
    return <div />;
  }

  return (
    <div className='flex flex-col width-full xlarge:[max-width:calc(10/12*100%)]'>
      <h1 className='text-heading-large content-emphasis margin-none margin-bottom-large'>
        {translate('Heading.Create', { itemType: translate('Label.AvatarCreationToken') })}
      </h1>
      <DisplayInformationComponent
        value={displayInformation}
        onChange={(e) => setDisplayInformation(e)}
        allowMakeupGroup={isMakeupTokensEnabled}
        enabledItemTypes={enabledItemTypes}
        enabledItemTypesMetadata={enabledItemTypesMetadata}
        maxNameLength={maxNameLength}
      />
      <Divider className='margin-y-medium margin-x-none' />
      <SaleInformationComponent
        value={saleInformation}
        onChange={(e) => setSaleInformation(e)}
        priceFloor={itemTypePricing[0]?.priceFloor}
        itemType={displayInformation.itemType}
        itemTypePricing={itemTypePricing}
        enabledItemTypesMetadata={enabledItemTypesMetadata}
        priceConfiguration={
          displayInformation.itemType === MakeupGroup ? (
            <MakeupTypeSelector
              makeupTypes={makeupTypeOptions}
              selectedMakeupTypes={displayInformation.makeupAssetTypes}
              onChange={handleMakeupAssetTypesChange}
              renderItemTypeDetails={renderItemTypePriceConfiguration}
            />
          ) : undefined
        }
      />
      <Divider className='margin-y-medium margin-x-none' />
      <CreationAdvanceComponent
        publishingAdvance={creationCosts.creationAdvanceRobux}
        creationFee={creationCosts.creationFeeRobux}
      />
      <div className='flex wrap gap-medium [margin-top:40px]'>
        <CancelButtonComponent
          clickFunction={returnToMonetizationAvatarCreationTokens}
          disabled={submitting}
          loading={false}
        />
        <SubmitButtonComponent
          clickFunction={handleSubmitButtonClick}
          disabled={!formValid || !routerReady}
          loading={submitting}
          price={getCreationPrice()}
        />
      </div>
      <PublishingDisclaimerComponent />
      {submitError !== null ? (
        <ErrorToast
          TitleKey='Message.PublishingUnsuccessful'
          ErrorMessagePrefixKey='Message.PublishErrorMsgPrefix'
          ErrorMessageKey={submitError}
          onClose={() => setSubmitError(null)}
        />
      ) : null}
    </div>
  );
};

export default withTranslation(CreateAvatarCreationTokenForm, [
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Navigation,
]);
