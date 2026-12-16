import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import type { TPageSettledOutcome } from '@rbx/unified-logger';
import { usePageSettled } from '@rbx/unified-logger/react';
import { assetToMprsAsset } from '@modules/marketplacePublishingRequirements/MarketplacePublishingRequirementsProvider';
import { useFetchUserCanManageCreatorStoreAsset } from '@modules/marketplacePublishingRequirements/MarketplacePublishingRequirementsQueries';
import { Asset } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components';
import FailureViewWithTranslation from '@modules/miscellaneous/components/FailureView/FailureView';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useGetAssetIsOpenUse } from '@modules/react-query/assetPermissions';
import { ASSET_ACCESS_FORM_ASSETS, EDIT_PERMISSION_ASSETS } from '../../constants';
import CreatorStoreConfiguration from '../../creatorStore/components/CreatorStoreConfiguration/CreatorStoreConfiguration';
import ConfigureGenericNoDistributionContainer from '../../genericDeveloperItem/ConfigureGenericNoDistributionContainer/ConfigureGenericNoDistributionContainer';
import ConfigureMediaFiatContainer from '../../media/ConfigureMediaFiatContainer/ConfigureMediaFiatContainer';
import { toAccountOwnedItem } from '../common';
import { useCurrentDeveloperItem } from '../DeveloperItemProvider';
import type { TConfigureDeveloperItemProps } from '../types';

type DeveloperItemTypeToContainerType = {
  [key: string]: FunctionComponent<React.PropsWithChildren<TConfigureDeveloperItemProps>>;
};

const getDeveloperItemTypeToContainer = (): DeveloperItemTypeToContainerType => {
  return {
    [Asset.Animation]: ConfigureGenericNoDistributionContainer,
    [Asset.Audio]: ConfigureMediaFiatContainer,
    [Asset.Decal]: CreatorStoreConfiguration,
    [Asset.MeshPart]: CreatorStoreConfiguration,
    [Asset.Model]: CreatorStoreConfiguration,
    [Asset.Plugin]: CreatorStoreConfiguration,
    [Asset.Video]: ConfigureMediaFiatContainer,
    [Asset.Image]: ConfigureGenericNoDistributionContainer,
    [Asset.Mesh]: ConfigureGenericNoDistributionContainer,
    [Asset.TextDocument]: ConfigureGenericNoDistributionContainer,
    [Asset.Voice]: ConfigureGenericNoDistributionContainer,
  };
};

const ConfigureDeveloperItemContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { translate, ready: areTranslationsReady } = useTranslation();
  const router = useRouter();

  const {
    canConfigureDeveloperItem,
    developerItemDetails,
    isLoadingDeveloperItem,
    refreshDeveloperItemDetails,
  } = useCurrentDeveloperItem();
  const assetId = developerItemDetails?.id ? parseInt(developerItemDetails.id, 10) : 0;
  const assetType = developerItemDetails?.type;
  const userCanConfigureDeveloperItem = canConfigureDeveloperItem === true;

  // Manage Asset Permissions
  // We only need to make this additional permissions call if the asset type supports sharing EDIT access
  const assetTypeRequiresManagePermissionCheck =
    assetType !== undefined && EDIT_PERMISSION_ASSETS.includes(assetType);
  const shouldCheckIfUserCanManageAsset =
    userCanConfigureDeveloperItem && assetTypeRequiresManagePermissionCheck;
  const {
    data: userCanManageAssetWithEditPermissions,
    isPending: isUserCanManageAssetLoading,
    isError: isUserCanManageAssetFetchFailed,
  } = useFetchUserCanManageCreatorStoreAsset(
    assetToMprsAsset(assetType),
    assetId,
    shouldCheckIfUserCanManageAsset,
  );
  const userCanManageAsset =
    userCanConfigureDeveloperItem &&
    (!shouldCheckIfUserCanManageAsset || userCanManageAssetWithEditPermissions);

  // Asset Access
  const enableAssetAccessForm =
    developerItemDetails !== null &&
    userCanConfigureDeveloperItem &&
    ASSET_ACCESS_FORM_ASSETS.includes(developerItemDetails.type);

  // Asset Access Status
  const { isError: isAssetOpenUseFetchFailed, isPending: isAssetOpenUseLoading } =
    useGetAssetIsOpenUse(assetId, enableAssetAccessForm, developerItemDetails?.type);

  const [isDeveloperItemInfoFetchFailed, setIsDeveloperItemInfoFetchFailed] =
    useState<boolean>(false);
  const [settledForm, setSettledForm] = useState<{
    assetId: string;
    outcome: TPageSettledOutcome | undefined;
  }>();

  const developerItemId = developerItemDetails?.id;
  // Configure forms act as the owner's account. Owners that aren't accounts get none here.
  const accountOwnedItem = useMemo(
    () => (developerItemDetails ? toAccountOwnedItem(developerItemDetails) : null),
    [developerItemDetails],
  );
  const handlePageSettled = useCallback(
    (outcome: TPageSettledOutcome | undefined) => {
      if (developerItemId !== undefined) {
        setSettledForm({ assetId: developerItemId, outcome });
      }
    },
    [developerItemId],
  );

  const handleDataFetchFailed = useCallback(() => {
    setIsDeveloperItemInfoFetchFailed(true);
  }, []);

  const refreshData = useCallback(() => {
    setIsDeveloperItemInfoFetchFailed(false);
    return refreshDeveloperItemDetails();
  }, [refreshDeveloperItemDetails]);

  const isPageLoading =
    isLoadingDeveloperItem ||
    (shouldCheckIfUserCanManageAsset && isUserCanManageAssetLoading) ||
    (enableAssetAccessForm && isAssetOpenUseLoading);
  let DeveloperItemContainer: DeveloperItemTypeToContainerType[string] | undefined;
  if (accountOwnedItem) {
    DeveloperItemContainer = ConfigureGenericNoDistributionContainer;
    if (userCanManageAsset) {
      DeveloperItemContainer = getDeveloperItemTypeToContainer()[accountOwnedItem.type];
    }
  }
  const isPageError =
    canConfigureDeveloperItem === false ||
    !developerItemDetails ||
    isDeveloperItemInfoFetchFailed ||
    (enableAssetAccessForm && isAssetOpenUseFetchFailed) ||
    !DeveloperItemContainer;
  const isTelemetryPending =
    isPageLoading ||
    !areTranslationsReady ||
    (developerItemId !== undefined && developerItemId !== String(router.query.id));
  // Rich forms load additional initial data after the outer permissions gates resolve.
  let pageSettledOutcome: TPageSettledOutcome | undefined;
  if (!isTelemetryPending) {
    if (isPageError) {
      pageSettledOutcome = 'error';
    } else if (DeveloperItemContainer === ConfigureGenericNoDistributionContainer) {
      pageSettledOutcome = 'ready';
      if (shouldCheckIfUserCanManageAsset && isUserCanManageAssetFetchFailed) {
        pageSettledOutcome = 'degraded';
      }
    } else if (settledForm?.assetId === developerItemId) {
      pageSettledOutcome = settledForm?.outcome;
    }
  }
  usePageSettled(pageSettledOutcome);

  if (isPageLoading) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  if (canConfigureDeveloperItem === false) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  if (
    developerItemDetails &&
    !isDeveloperItemInfoFetchFailed &&
    (!enableAssetAccessForm || !isAssetOpenUseFetchFailed)
  ) {
    if (DeveloperItemContainer && accountOwnedItem) {
      return (
        <DeveloperItemContainer
          key={accountOwnedItem.id}
          developerItemDetails={accountOwnedItem}
          enableAssetAccessForm={enableAssetAccessForm}
          onDataFetchFailed={handleDataFetchFailed}
          onPageSettled={handlePageSettled}
        />
      );
    }
    return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
  }

  return (
    <FailureViewWithTranslation
      buttonText={translate('Action.FailedToLoadPage')}
      message={translate('Message.FailedToLoadPage')}
      onReload={refreshData}
      title={translate('Heading.FailedToLoadPage')}
    />
  );
};

export default withTranslation(ConfigureDeveloperItemContainer, [
  TranslationNamespace.AssetUpload,
  TranslationNamespace.PlaceThumbnails,
  TranslationNamespace.Error,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Creations,
  TranslationNamespace.DeveloperItem,
  TranslationNamespace.Navigation,
  TranslationNamespace.RightsPortal,
  TranslationNamespace.MarketplaceOnboarding,
  TranslationNamespace.SocialLinks,
  TranslationNamespace.SocialLinksAgeVerificationUpsell,
]);
