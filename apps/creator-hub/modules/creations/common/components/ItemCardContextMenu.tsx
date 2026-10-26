import type { FunctionComponent } from 'react';
import React, { Fragment, useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { Icon, Menu, MenuSection, MenuSeparator } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import { analyticsPerformanceNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import buildExperienceAnalyticsUrlWithParams from '@modules/charts-generic/utils/analyticsUrlBuilder';
import { Item, toastDurationTime } from '@modules/miscellaneous/common';
import { getUrlForItemType } from '@modules/miscellaneous/urls';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useGetActivationEligibilityForUniverse } from '@modules/react-query/develop';
import { resolveServerManagementUrl } from '@modules/server-management/utils/serverManagementRoutes';
import ItemCardAddToFolderButton from '../../avatarItem/components/ItemCardAddToFolderButton';
import ItemCardCopyShareLinkButton from '../../avatarItem/components/ItemCardCopyShareLinkButton';
import ItemCardCreateShareLinkButton from '../../avatarItem/components/ItemCardCreateShareLinkButton';
import AddVariantDialog from '../../itemConfiguration/components/AddVariantDialog';
import ItemCardMigratePlaceButton from '../../places/components/ItemCardMigratePlaceButton';
import type CreationData from '../interfaces/CreationData';
import ItemCardArchiveButton from './ItemCardArchiveButton';
import ItemCardDeleteLookButton from './ItemCardDeleteLookButton';
import ItemCardDelistButton from './ItemCardDelistButton';
import ItemCardPrivacyButton from './ItemCardPrivacyButton';
import ItemCardRemoveFromFolderButton from './ItemCardRemoveFromFolderButton';
import ItemCardRemovePlacesButton from './ItemCardRemovePlacesButton';
import ItemCardToggleSaleButton from './ItemCardToggleSaleButton';
import type { ReachStatus } from './ReachStatusBadge';
import TrackedMenuItem from './TrackedMenuItem';

export interface ItemCardContextMenuProps {
  itemType: Item;
  creation: CreationData;
  removeItem: () => void;
  updateItemPrivacy: (isActive: boolean, reachStatus?: ReachStatus) => void;
  updateItem: (item: CreationData) => void;
  url?: string;
  handleClose: () => void;
  creatorIsEligibleForGuidelines?: boolean;
  toggleEnableItem?: (enable: boolean) => void;
  isMarketplaceAssetType?: boolean;
  isVariantAllowed?: boolean;
  openShareLinkDialog?: () => void;
  openAddToFolderDialog?: () => void;
}

const ItemCardContextMenu: FunctionComponent<React.PropsWithChildren<ItemCardContextMenuProps>> = ({
  itemType,
  creation,
  removeItem,
  updateItemPrivacy,
  updateItem,
  url,
  handleClose,
  creatorIsEligibleForGuidelines = true,
  toggleEnableItem,
  isMarketplaceAssetType,
  isVariantAllowed,
  openShareLinkDialog,
  openAddToFolderDialog,
}) => {
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const { user } = useAuthentication();

  const router = useRouter();
  const onlyShowToggleEnableMenuItem = useMemo(() => {
    return !!toggleEnableItem && creation.universeProductConfigEnabled !== undefined;
  }, [toggleEnableItem, creation.universeProductConfigEnabled]);

  const { data: activationEligibility, isError } = useGetActivationEligibilityForUniverse(
    itemType === Item.Game ? creation.universeId : undefined,
  );
  // If there's an error, assume the user is eligible. final save will block if they are not eligible.
  const isActivationEligible = isError ? true : (activationEligibility?.isEligible ?? false);

  const shouldShowPrivacyButton = useMemo(() => {
    if (itemType !== Item.Game || creation.isArchived) {
      return false;
    }
    if (creation.isActive) {
      return true;
    }
    return isActivationEligible;
  }, [itemType, creation.isArchived, creation.isActive, isActivationEligible]);

  const [showAddVariantDialog, setShowAddVariantDialog] = useState(false);
  const itemId = useMemo(() => {
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check
    switch (itemType) {
      case Item.Bundle:
        return creation.bundleId;
      case Item.Look:
        return creation.lookId;
      default:
        return creation.assetId;
    }
  }, [itemType, creation.bundleId, creation.lookId, creation.assetId]);

  const showBottomMsg = useCallback(
    (msg: string) => {
      enqueue({
        message: <span data-testid='success-message'>{msg}</span>,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: closeSnackbar,
      });
    },
    [enqueue, closeSnackbar],
  );

  const copyText = useCallback(
    (text: string | undefined, itemName?: string) => {
      void navigator.clipboard.writeText(text ?? '').then(() => {
        if (itemName) {
          showBottomMsg(translate('Message.CopySuccess', { item: itemName }));
        }
      });
      handleClose();
    },
    [showBottomMsg, translate, handleClose],
  );

  const getCopyIdKey = () => {
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check
    switch (itemType) {
      case Item.Game:
        return 'Action.CopyStartPlaceID';
      case Item.Bundle:
        return 'Action.CopyBundleID';
      case Item.AvatarCreationToken:
        return 'Action.CopyTokenID';
      case Item.Look:
        return 'Action.CopyLookID';
      default:
        return 'Action.CopyAssetID';
    }
  };

  const copyItemId = () => {
    let id;
    let translateKey = 'Label.AssetID';
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check
    switch (itemType) {
      case Item.DeveloperProduct:
        id = creation.productId;
        break;
      case Item.Bundle:
        translateKey = 'Label.BundleID';
        id = creation.bundleId;
        break;
      case Item.AvatarCreationToken:
        translateKey = 'Label.TokenID';
        id = creation.assetId;
        break;
      case Item.Look:
        translateKey = 'Label.LookID';
        id = creation.lookId;
        break;
      default:
        id = creation.assetId;
        break;
    }
    copyText(String(id), translate(translateKey));
  };

  const shouldShowCopyUrl = Boolean(url && !onlyShowToggleEnableMenuItem && !creation.isIEC);
  const shouldShowCopyUniverseId = itemType === Item.Game && process.env.buildTarget !== 'luobu';
  const shouldShowCopyAssetUri =
    itemType === Item.CatalogAsset ||
    (itemType === Item.LibraryAsset && !onlyShowToggleEnableMenuItem);

  const shouldShowRestartMenu = itemType === Item.Game && !creation.isArchived;

  // The analytics button should not be shown for items the user didn't create
  const shouldShowAnalyticsUrl =
    (itemType === Item.CatalogAsset || itemType === Item.Bundle) &&
    !onlyShowToggleEnableMenuItem &&
    !creation.isIEC &&
    user?.id === creation.userId;

  let analyticsUrl: string | undefined;
  if (itemId !== undefined) {
    analyticsUrl =
      itemType === Item.Bundle
        ? dashboard.getBundleAnalyticsUrl(Number(itemId))
        : dashboard.getCatalogAnalyticsUrl(Number(itemId));
  }

  const isCatalogItem = itemType === Item.CatalogAsset || itemType === Item.Bundle;
  const shouldShowOpenInNewTab = Boolean(url && !onlyShowToggleEnableMenuItem && !creation.isIEC);
  const shouldShowExperienceDetails = itemType === Item.Game && process.env.buildTarget !== 'luobu';
  const shouldShowCopyId =
    itemType !== Item.Places && itemType !== Item.CreatedPlaces && !onlyShowToggleEnableMenuItem;
  const shouldShowShareLinks =
    isCatalogItem && !creation.isIEC && !onlyShowToggleEnableMenuItem && !!openShareLinkDialog;
  const shouldShowDelist = isCatalogItem && !creation.isIEC && !onlyShowToggleEnableMenuItem;
  const shouldShowEnableSale = itemType === Item.CatalogAsset && onlyShowToggleEnableMenuItem;
  const shouldShowToggleSale =
    !!isMarketplaceAssetType && itemType !== Item.AvatarCreationToken && !creation.isIEC;
  const shouldShowAddToFolder =
    isCatalogItem &&
    !onlyShowToggleEnableMenuItem &&
    creation.containingFolderId === undefined &&
    !!openAddToFolderDialog;
  const shouldShowRemoveFromFolder = creation.containingFolderId !== undefined;
  const shouldShowRemovePlaces =
    (itemType === Item.Places || itemType === Item.CreatedPlaces) && !creation.isStartPlace;
  const shouldShowDeleteLook = itemType === Item.Look && !!creation.lookId;

  const isShowingAnalytics = shouldShowAnalyticsUrl && analyticsUrl !== undefined;
  const isCopySectionShown =
    shouldShowCopyUrl || shouldShowCopyUniverseId || shouldShowCopyAssetUri || shouldShowCopyId;
  const isOpenSectionShown = shouldShowOpenInNewTab || shouldShowExperienceDetails;
  const isItemActionsShown =
    isShowingAnalytics ||
    !!isVariantAllowed ||
    shouldShowShareLinks ||
    shouldShowDelist ||
    shouldShowEnableSale;
  const isManageSectionShown =
    shouldShowPrivacyButton ||
    shouldShowRestartMenu ||
    !!creation.isDirectlyArchivable ||
    shouldShowRemovePlaces ||
    itemType === Item.Places ||
    shouldShowToggleSale ||
    shouldShowAddToFolder ||
    shouldShowRemoveFromFolder ||
    shouldShowDeleteLook;

  const copyItems = (
    <>
      {shouldShowCopyUrl && (
        <TrackedMenuItem
          itemKey='Action.CopyURL'
          title={translate('Action.CopyURL')}
          disabled={!creatorIsEligibleForGuidelines}
          onClick={() => copyText(url, translate('Label.URL'))}
        />
      )}
      {shouldShowCopyUniverseId && (
        <TrackedMenuItem
          itemKey='Action.CopyUniverseID'
          title={translate('Action.CopyUniverseID')}
          disabled={!creatorIsEligibleForGuidelines}
          onClick={() => copyText(String(creation.universeId), translate('Label.UniverseID'))}
        />
      )}
      {shouldShowCopyAssetUri && (
        <TrackedMenuItem
          itemKey='Action.CopyAssetURI'
          title={translate('Action.CopyAssetURI')}
          onClick={() => copyText(`rbxassetid://${creation.assetId}`, translate('Label.AssetURI'))}
        />
      )}
      {shouldShowCopyId && (
        <TrackedMenuItem
          itemKey={getCopyIdKey()}
          title={translate(getCopyIdKey())}
          disabled={!creatorIsEligibleForGuidelines}
          onClick={copyItemId}
        />
      )}
      {shouldShowShareLinks && (
        <ItemCardCopyShareLinkButton creation={creation} handleClose={handleClose} />
      )}
    </>
  );

  const openItems = (
    <>
      {shouldShowOpenInNewTab && (
        <TrackedMenuItem
          itemKey='Action.OpenInNewTab'
          title={translate('Action.OpenInNewTab')}
          disabled={!creatorIsEligibleForGuidelines}
          onClick={() => {
            window.open(url, '_blank')?.focus();
            handleClose();
          }}
        />
      )}
      {shouldShowExperienceDetails && (
        <TrackedMenuItem
          itemKey='Action.OpenExperienceDetails'
          title={translate('Action.OpenExperienceDetails')}
          disabled={!creatorIsEligibleForGuidelines}
          trailing={<Icon name='icon-regular-arrow-up-right-from-square' size='Small' />}
          onClick={() => {
            window
              .open(getUrlForItemType(Item.Game, Number(creation.assetId ?? 0)) ?? '', '_blank')
              ?.focus();
            handleClose();
          }}
        />
      )}
    </>
  );

  const itemActionItems = (
    <>
      {isVariantAllowed && (
        <TrackedMenuItem
          itemKey='Action.AddVariant'
          // oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing placeholder (@mryumae TODO), unrelated to this migration
          title='Lorem ipsum'
          onClick={() => {
            setShowAddVariantDialog(true);
          }}
        />
      )}
      {shouldShowShareLinks && openShareLinkDialog && (
        <ItemCardCreateShareLinkButton
          creation={creation}
          onOpenDialog={openShareLinkDialog}
          handleClose={handleClose}
        />
      )}
      {isShowingAnalytics && (
        <TrackedMenuItem
          itemKey='Action.Analytics'
          title={translate('Action.Analytics')}
          href={analyticsUrl}
        />
      )}
      {shouldShowDelist && (
        <ItemCardDelistButton
          creation={creation}
          handleClose={handleClose}
          removeItem={removeItem}
          itemType={itemType}
        />
      )}
      {shouldShowEnableSale && (
        <TrackedMenuItem
          itemKey={creation.universeProductConfigEnabled ? 'Label.DisableSale' : 'Label.EnableSale'}
          title={
            creation.universeProductConfigEnabled
              ? translate('Label.DisableSale')
              : translate('Label.EnableSale')
          }
          className={creation.universeProductConfigEnabled ? 'content-action-alert' : undefined}
          onClick={() => {
            toggleEnableItem?.(!creation.universeProductConfigEnabled);
            handleClose();
          }}
        />
      )}
    </>
  );

  const experienceItems = (
    <>
      <TrackedMenuItem
        data-testid='experience-menu-item-localization'
        itemKey='Action.ConfigureLocalization'
        title={translate('Action.ConfigureLocalization')}
        disabled={!creatorIsEligibleForGuidelines}
        href={`/dashboard/creations/experiences/${creation.universeId}/localization`}
      />
      {process.env.buildTarget !== 'luobu' && (
        <TrackedMenuItem
          data-testid='experience-menu-item-badge'
          itemKey='Action.CreateBadge'
          title={translate('Action.CreateBadge')}
          disabled={!creatorIsEligibleForGuidelines}
          href={`/dashboard/creations/experiences/${creation.universeId}/badges/create`}
        />
      )}
      <TrackedMenuItem
        data-testid='experience-menu-item-devEx'
        itemKey='Action.ViewRealTimeStats'
        title={translate('Action.ViewRealTimeStats')}
        disabled={!creatorIsEligibleForGuidelines}
        href={buildExperienceAnalyticsUrlWithParams(
          analyticsPerformanceNavigationItem,
          {},
          creation.universeId ?? 0,
        )}
      />
    </>
  );

  const manageItems = (
    <>
      {shouldShowPrivacyButton && (
        <ItemCardPrivacyButton
          creation={creation}
          updateItemPrivacy={updateItemPrivacy}
          handleClose={handleClose}
          isDisabled={!creatorIsEligibleForGuidelines}
        />
      )}
      {shouldShowRestartMenu && (
        <TrackedMenuItem
          itemKey='Action.RestartServersSubmenu'
          title={translate('SelectablePlacesTable.Button.RestartServers')}
          disabled={!creatorIsEligibleForGuidelines}
          onClick={() => {
            void resolveServerManagementUrl(creation.universeId ?? 0).then((serverManagementUrl) =>
              // oxlint-disable-next-line rbx/no-router-navigation-in-click-handler -- pre-existing router.push
              router.push(serverManagementUrl),
            );
            handleClose();
          }}
        />
      )}
      {creation.isDirectlyArchivable && (
        <ItemCardArchiveButton
          itemType={itemType}
          creation={creation}
          removeItem={removeItem}
          handleClose={handleClose}
          isDisabled={!creatorIsEligibleForGuidelines}
        />
      )}
      {shouldShowRemovePlaces && (
        <ItemCardRemovePlacesButton
          creation={creation}
          removeItem={removeItem}
          handleClose={handleClose}
          isDisabled={!creatorIsEligibleForGuidelines}
        />
      )}
      {itemType === Item.Places && (
        <ItemCardMigratePlaceButton
          creation={creation}
          handleClose={handleClose}
          isDisabled={!creatorIsEligibleForGuidelines}
        />
      )}
      {shouldShowToggleSale && (
        <ItemCardToggleSaleButton
          creation={creation}
          updateItem={updateItem}
          handleClose={handleClose}
        />
      )}
      {shouldShowAddToFolder && openAddToFolderDialog && (
        <ItemCardAddToFolderButton onOpenDialog={openAddToFolderDialog} />
      )}
      {shouldShowRemoveFromFolder && (
        <ItemCardRemoveFromFolderButton
          creation={creation}
          handleClose={handleClose}
          removeItem={removeItem}
        />
      )}
      {shouldShowDeleteLook && (
        <ItemCardDeleteLookButton
          lookId={creation.lookId?.toString() ?? ''}
          lookType={creation.lookType}
        />
      )}
    </>
  );

  const openSection = { key: 'open', isShown: isOpenSectionShown, items: openItems };
  const copySection = { key: 'copy', isShown: isCopySectionShown, items: copyItems };
  const sections = (
    itemType === Item.Game
      ? [
          openSection,
          copySection,
          { key: 'experience', isShown: true, items: experienceItems },
          { key: 'manage', isShown: isManageSectionShown, items: manageItems },
        ]
      : [
          openSection,
          copySection,
          {
            key: 'actions',
            isShown: isItemActionsShown || isManageSectionShown,
            items: (
              <>
                {itemActionItems}
                {manageItems}
              </>
            ),
          },
        ]
  ).filter((section) => section.isShown);

  return (
    <>
      <Menu size='Medium'>
        {sections.map((section, index) => (
          <Fragment key={section.key}>
            {index > 0 && <MenuSeparator />}
            <MenuSection>{section.items}</MenuSection>
          </Fragment>
        ))}
      </Menu>

      {isVariantAllowed && itemId !== undefined && (
        <AddVariantDialog
          showAddVariantDialog={showAddVariantDialog}
          setShowAddVariantDialog={setShowAddVariantDialog}
          itemType={itemType}
          itemId={Number(itemId)}
        />
      )}
    </>
  );
};

export default ItemCardContextMenu;
