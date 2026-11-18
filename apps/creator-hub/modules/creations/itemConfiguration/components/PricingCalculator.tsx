import type { FunctionComponent } from 'react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  V1ItemsPriceFloorGetCollectibleItemTypeEnum,
  V1ItemsPriceFloorGetCreationTypeEnum,
  V1PermissionsActionAllowedForItemTypeGetActionEnum,
  V1PermissionsActionAllowedForItemTypeGetAssetTypeEnum,
  V1PermissionsItemTypesGetActionEnum,
  V1PermissionsItemTypesGetTargetTypesEnum,
} from '@rbx/client-itemconfiguration/v1';
import { HubMeta, buildTitle } from '@rbx/creator-hub-history';
import {
  Divider,
  Dropdown,
  Icon,
  Menu,
  MenuItem,
  ProgressCircle,
  Checkbox,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import itemConfigurationClient, {
  CategoryDomain,
  type CategoryNode,
} from '@modules/clients/itemconfiguration';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  getTaxonomyDisplayName,
  translateAssetType,
  translateBundleInfoTypeToBundleType,
} from '../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';
import {
  buildCategoryToItemTypeMap,
  buildPricingCalculatorCategories,
  isAssetItemType,
  isBundleInfoBundleType,
  parseAllowedItemTypes,
  type CategoryToItemTypeMap,
} from '../utils/pricingCalculatorCategoryUtils';

enum LoadingStatus {
  LOADING = 0,
  FAILED = 1,
  SUCCESS = 2,
}

const fetchPricingCalculatorOptions = async () => {
  const [categoriesResponse, allowedItemTypesResponse] = await Promise.all([
    itemConfigurationClient.getItemCategories(CategoryDomain.NUMBER_3),
    itemConfigurationClient.getAllowedAssetTypes(
      V1PermissionsItemTypesGetActionEnum.NUMBER_3, // IecCreation
      [
        V1PermissionsItemTypesGetTargetTypesEnum.NUMBER_0,
        V1PermissionsItemTypesGetTargetTypesEnum.NUMBER_1,
      ],
    ),
  ]);

  const categoryNodes = categoriesResponse.categories ?? [];
  const allowedItemTypes = parseAllowedItemTypes(
    allowedItemTypesResponse.allowedAssetTypes,
    allowedItemTypesResponse.allowedBundleTypes,
  );

  return {
    categoryNodes,
    categoryToItemType: buildCategoryToItemTypeMap(categoryNodes),
    allowedItemTypes,
  };
};

const PricingResultRow = ({
  label,
  value,
  isHidden = false,
}: {
  label: string;
  value: number | undefined;
  isHidden?: boolean;
}) => (
  <div
    className={`flex items-center gap-small ${isHidden ? 'invisible' : ''}`}
    aria-hidden={isHidden ? true : undefined}>
    <span className='text-body-large'>{label}</span>
    <Icon name='icon-filled-robux' size='Small' aria-hidden />
    <span className='text-body-large content-emphasis'>{value?.toLocaleString() ?? '-'}</span>
  </div>
);

const QUERY_PARAM_KEYS = ['category', 'isPbr', 'isEmissive', 'isLimited', 'isIec'] as const;

const parseBoolParam = (v: string | string[] | undefined): boolean => v === 'true' || v === '1';

const PricingCalculator: FunctionComponent<React.PropsWithChildren> = () => {
  const { translate } = useTranslation();
  const [queryParams, setQueryParamValues] = useQueryParams(QUERY_PARAM_KEYS);

  const [loadingStatus, setLoadingStatus] = useState<LoadingStatus>(LoadingStatus.LOADING);
  const [priceFloor, setPriceFloor] = useState<number | undefined>(undefined);
  const [paidItemPublishingFee, setPaidItemPublishingFee] = useState<number | undefined>(undefined);
  const [freeItemPublishingFee, setFreeItemPublishingFee] = useState<number | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);

  const [categoryNodes, setCategoryNodes] = useState<CategoryNode[]>([]);
  const [categoryToItemType, setCategoryToItemType] = useState<CategoryToItemTypeMap>(new Map());
  const [allowedItemTypes, setAllowedItemTypes] = useState<string[]>([]);

  const isIec = parseBoolParam(queryParams.isIec ?? undefined);
  const isLimited = parseBoolParam(queryParams.isLimited ?? undefined);
  const isPbr = parseBoolParam(queryParams.isPbr ?? undefined);
  const [isEmissivePermitted, setIsEmissivePermitted] = useState(false);
  const isEmissive = isEmissivePermitted && parseBoolParam(queryParams.isEmissive ?? undefined);

  const categories = useMemo(() => {
    if (!isIec) {
      return buildPricingCalculatorCategories(categoryNodes);
    }

    return buildPricingCalculatorCategories(categoryNodes, new Set(allowedItemTypes));
  }, [categoryNodes, allowedItemTypes, isIec]);

  const categoryCanonicalName =
    typeof queryParams.category === 'string' &&
    categories.some((c) => c.name === queryParams.category)
      ? queryParams.category
      : undefined;
  const categoryId = categoryCanonicalName
    ? categories.find((c) => c.name === categoryCanonicalName)?.id
    : undefined;

  const itemTypeForPriceFloor =
    isIec && categoryId !== undefined ? categoryToItemType.get(categoryId) : undefined;
  const categoryIdForPriceFloor = !isIec ? categoryId : undefined;

  useEffect(() => {
    const loadPricingCalculatorOptions = async () => {
      try {
        const response = await fetchPricingCalculatorOptions();
        setCategoryNodes(response.categoryNodes);
        setCategoryToItemType(response.categoryToItemType);
        setAllowedItemTypes(response.allowedItemTypes);
        setLoadingStatus(LoadingStatus.SUCCESS);
      } catch {
        setLoadingStatus(LoadingStatus.FAILED);
      }
    };
    void loadPricingCalculatorOptions();
  }, []);

  useEffect(() => {
    const fetchMetadataPermissions = async () => {
      // Hardcoded to check if the metadata is allowed for a BackAccessory since the categories use taxonomy and not asset/bundle types.
      // Assumes future metadata will be allowed for BackAccessory - if not, this will need to be updated to check for a correct asset/bundle type.
      const response = await itemConfigurationClient.isActionAllowedForItemType(
        V1PermissionsActionAllowedForItemTypeGetActionEnum.NUMBER_6,
        undefined,
        V1PermissionsActionAllowedForItemTypeGetAssetTypeEnum.NUMBER_46,
        undefined,
        true,
      );
      setIsEmissivePermitted(response.metadataPermissions?.EmissiveResult === true);
    };
    void fetchMetadataPermissions();
  }, []);

  useEffect(() => {
    if (loadingStatus !== LoadingStatus.SUCCESS) {
      return;
    }

    const hasCategoryParam =
      queryParams.category != null &&
      queryParams.category !== '' &&
      !(Array.isArray(queryParams.category) && queryParams.category.length === 0);

    if (!hasCategoryParam || categoryCanonicalName !== undefined) {
      return;
    }

    setQueryParamValues({ category: undefined }, { skipHistory: true });
  }, [loadingStatus, categoryCanonicalName, queryParams.category, setQueryParamValues]);

  useEffect(() => {
    const limitedInUrl = queryParams.isLimited === 'true' || queryParams.isLimited === '1';
    const iecInUrl = queryParams.isIec === 'true' || queryParams.isIec === '1';

    if (isIec && limitedInUrl) {
      setQueryParamValues({ isLimited: undefined }, { skipHistory: true });
      return;
    }
    if (isLimited && iecInUrl) {
      setQueryParamValues({ isIec: undefined }, { skipHistory: true });
    }
  }, [isIec, isLimited, queryParams.isIec, queryParams.isLimited, setQueryParamValues]);

  useEffect(() => {
    let isCancelled = false;

    const fetchPriceFloor = async () => {
      if (categoryId === undefined) {
        setPriceFloor(undefined);
        setPaidItemPublishingFee(undefined);
        setFreeItemPublishingFee(undefined);
        setErrorMessage(undefined);
        return;
      }

      try {
        const assetType =
          itemTypeForPriceFloor !== undefined && isAssetItemType(itemTypeForPriceFloor)
            ? translateAssetType(itemTypeForPriceFloor)
            : undefined;
        const bundleType =
          itemTypeForPriceFloor !== undefined && isBundleInfoBundleType(itemTypeForPriceFloor)
            ? translateBundleInfoTypeToBundleType(itemTypeForPriceFloor)
            : undefined;
        const response = await itemConfigurationClient.getPriceFloorFromVariables(
          isLimited
            ? V1ItemsPriceFloorGetCollectibleItemTypeEnum.NUMBER_1
            : V1ItemsPriceFloorGetCollectibleItemTypeEnum.NUMBER_2,
          isIec
            ? V1ItemsPriceFloorGetCreationTypeEnum.NUMBER_2
            : V1ItemsPriceFloorGetCreationTypeEnum.NUMBER_1,
          isPbr,
          assetType,
          bundleType,
          categoryIdForPriceFloor,
          isEmissive,
        );
        if (isCancelled) {
          return;
        }
        setPriceFloor(response.priceFloor ?? undefined);
        setPaidItemPublishingFee(response.paidItemPublishingFee?.publishingFeeInRobux ?? undefined);
        setFreeItemPublishingFee(response.freeItemPublishingFee?.publishingFeeInRobux ?? undefined);
        setErrorMessage(undefined);
      } catch {
        if (isCancelled) {
          return;
        }
        setPriceFloor(undefined);
        setPaidItemPublishingFee(undefined);
        setFreeItemPublishingFee(undefined);
        setErrorMessage(translate('Message.FailedToGetPriceFloor'));
      }
    };

    void fetchPriceFloor();

    return () => {
      isCancelled = true;
    };
  }, [
    translate,
    isIec,
    itemTypeForPriceFloor,
    categoryId,
    categoryIdForPriceFloor,
    isLimited,
    isPbr,
    isEmissive,
  ]);

  if (loadingStatus === LoadingStatus.LOADING) {
    return (
      <div className='flex justify-center padding-y-xlarge'>
        <ProgressCircle
          ariaLabel={translate('Label.Loading')}
          data-testid='loading'
          size='Large'
          variant='Indeterminate'
        />
      </div>
    );
  }

  if (loadingStatus === LoadingStatus.FAILED) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
      />
    );
  }

  return (
    <div className='flex flex-col gap-xlarge'>
      <div className='flex flex-col gap-small'>
        <h1 className='text-heading-large content-emphasis margin-none'>
          {translate('Heading.PricingCalculatorTitle')}
        </h1>
        <HubMeta title={buildTitle(translate('Heading.PricingCalculatorTitle'))} />
      </div>
      <div className='relative margin-top-small'>
        {/* Rows stay rendered while hidden so the inputs below don't shift. */}
        <div
          className={`flex flex-col gap-small ${errorMessage ? 'invisible' : ''}`}
          aria-hidden={errorMessage ? true : undefined}>
          <PricingResultRow label={translate('Label.CurrentPriceFloor')} value={priceFloor} />
          <PricingResultRow
            label={translate('Label.PublishingAdvanceWithSeparator')}
            value={paidItemPublishingFee}
          />
          <PricingResultRow
            label={translate('Label.FreeItemPerUnitPublishingFee')}
            value={freeItemPublishingFee}
            isHidden={freeItemPublishingFee === undefined}
          />
        </div>
        {errorMessage && (
          <p
            className='absolute inset-[0] text-body-large content-system-alert margin-none'
            role='alert'>
            {errorMessage}
          </p>
        )}
      </div>
      <Divider />
      <div className='flex flex-col gap-xxlarge'>
        <div className='flex wrap items-end gap-medium'>
          <Dropdown
            ariaLabel={translate('Label.Category')}
            className='[width:240px] max-width-full'
            label={translate('Label.Category')}
            onValueChange={(value) =>
              setQueryParamValues({ category: value || undefined }, { skipHistory: true })
            }
            placeholder={translate('Label.Category')}
            size='Large'
            value={categoryCanonicalName ?? ''}>
            <Menu>
              {categories
                .map((cat) => ({
                  name: cat.name,
                  localizedName: getTaxonomyDisplayName(cat.name, translate),
                }))
                .sort((a, b) =>
                  a.localizedName.localeCompare(b.localizedName, undefined, {
                    sensitivity: 'base',
                  }),
                )
                .map(({ name, localizedName }) => {
                  return <MenuItem key={name} title={localizedName} value={name} />;
                })}
            </Menu>
          </Dropdown>
        </div>
        <div className='flex wrap gap-medium'>
          <Checkbox
            isChecked={isIec}
            isDisabled={isLimited}
            label={translate('Label.InExperienceCreation')}
            onCheckedChange={() =>
              setQueryParamValues(
                isIec ? { isIec: false } : { isIec: true, isLimited: undefined },
                { skipHistory: true },
              )
            }
            placement='Start'
            size='Large'
          />
          <Checkbox
            isChecked={isLimited}
            isDisabled={isIec}
            label={translate('Label.Limited')}
            onCheckedChange={() =>
              setQueryParamValues(
                isLimited ? { isLimited: false } : { isLimited: true, isIec: undefined },
                { skipHistory: true },
              )
            }
            placement='Start'
            size='Large'
          />
          <Checkbox
            isChecked={isPbr}
            label={translate('Label.PBR')}
            onCheckedChange={() => setQueryParamValues({ isPbr: !isPbr }, { skipHistory: true })}
            placement='Start'
            size='Large'
          />
          {isEmissivePermitted && (
            <Checkbox
              isChecked={isEmissive}
              label={translate('Label.Emissive')}
              onCheckedChange={() =>
                setQueryParamValues({ isEmissive: !isEmissive }, { skipHistory: true })
              }
              placement='Start'
              size='Large'
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default withTranslation(PricingCalculator, [
  TranslationNamespace.AssetTypes,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Taxonomy,
]);
