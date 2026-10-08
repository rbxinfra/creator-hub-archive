import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Button, Dialog, useSnackbar } from '@rbx/ui';
import ShareLinksSubTab from '@modules/analytics-home-page/ShareLinksTab/ShareLinksSubTab';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { CreatorLink, CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import { Item } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import CreatedShareLinkDialog from '@modules/share-links/components/CreatedShareLinkDialog';
import CreateMarketplaceShareLinkDialog from '@modules/share-links/components/CreateMarketplaceShareLinkDialog';
import TrackedMenuItem from '../../common/components/TrackedMenuItem';
import type CreationData from '../../common/interfaces/CreationData';
import isEligibleForMarketplaceShareLink from '../utils/isEligibleForMarketplaceShareLink';

const keepKeysInDialog = (event: React.KeyboardEvent) => {
  if (event.key !== 'Escape') {
    event.stopPropagation();
  }
};

type TItemCardCreateShareLinkButtonProps = {
  creation: CreationData;
  itemType: Item.CatalogAsset | Item.Bundle;
  handleClose: () => void;
};

const ItemCardCreateShareLinkButton: FunctionComponent<TItemCardCreateShareLinkButtonProps> = ({
  creation,
  itemType,
  handleClose,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const { enqueue } = useSnackbar();
  const group = useCurrentGroup();
  const { data: collectiblesMetadata } = useGetMetadata(itemconfigurationClient);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [createdShareUrl, setCreatedShareUrl] = useState<string>();

  const openDialog = useCallback(() => setIsDialogOpen(true), []);

  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
    handleClose();
  }, [handleClose]);

  const dialogTransitionProps = useMemo(
    () => ({ onExited: () => setCreatedShareUrl(undefined) }),
    [],
  );

  const onCreateLink = useCallback(
    (link: CreatorLink) => {
      if (link.shareUrl) {
        setCreatedShareUrl(link.shareUrl);
      } else {
        closeDialog();
      }
    },
    [closeDialog],
  );

  const copyLink = useCallback(
    (url: string) => {
      void navigator.clipboard.writeText(url);
      enqueue({
        message: translate('Label.CopiedToClipboard'),
        autoHide: true,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
      });
    },
    [enqueue, translate],
  );

  const isMarketplaceAffiliateLinkUiEnabled =
    collectiblesMetadata !== undefined &&
    'isMarketplaceAffiliateLinkUiEnabled' in collectiblesMetadata &&
    collectiblesMetadata.isMarketplaceAffiliateLinkUiEnabled === true;
  const targetType: CreatorLinkTargetType = itemType === Item.Bundle ? 'bundle' : 'asset';
  const targetId = itemType === Item.Bundle ? creation.bundleId : creation.assetId;

  if (
    !isMarketplaceAffiliateLinkUiEnabled ||
    targetId === undefined ||
    !isEligibleForMarketplaceShareLink(creation)
  ) {
    return null;
  }

  const marketplaceShareLinksUrl = `${dashboard.getUrl(
    group ? String(group.id) : undefined,
    undefined,
    'ShareLink',
  )}&${AnalyticsQueryParams.ShareLinksTab}=${ShareLinksSubTab.MarketplaceLinks}`;

  return (
    <>
      <TrackedMenuItem onClick={openDialog} itemKey='Action.CreateShareLink'>
        {translate('Action.CreateShareLink')}
      </TrackedMenuItem>
      <Dialog
        open={isDialogOpen}
        maxWidth='Medium'
        fullWidth
        onClose={closeDialog}
        onKeyDown={keepKeysInDialog}
        TransitionProps={dialogTransitionProps}>
        {createdShareUrl ? (
          <CreatedShareLinkDialog
            shareLink={createdShareUrl}
            copyLink={copyLink}
            close={closeDialog}
            isMarketplaceLink
            secondaryAction={
              <Button
                size='large'
                variant='outlined'
                color='secondary'
                component={NextLink}
                href={marketplaceShareLinksUrl}
                onClick={closeDialog}>
                {translateWithNamespace(
                  TranslationNamespace.ShareLinkAnalytics,
                  'Label.ViewShareLinksV2',
                )}
              </Button>
            }
          />
        ) : (
          <CreateMarketplaceShareLinkDialog
            onCreateLink={onCreateLink}
            close={closeDialog}
            lockedTarget={{
              targetType,
              targetId: String(targetId),
              name: creation.name,
              assetType: creation.assetType,
            }}
          />
        )}
      </Dialog>
    </>
  );
};

export default withTranslation(ItemCardCreateShareLinkButton, [
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.ShareLinkAnalytics,
]);
