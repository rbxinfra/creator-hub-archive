import type { FunctionComponent } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import { Item } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import TrackedMenuItem from '../../common/components/TrackedMenuItem';
import type CreationData from '../../common/interfaces/CreationData';
import isEligibleForMarketplaceShareLink from '../utils/isEligibleForMarketplaceShareLink';

type TItemCardCreateShareLinkButtonProps = {
  creation: CreationData;
  itemType: Item.CatalogAsset | Item.Bundle;
  onOpenDialog: VoidFunction;
};

const ItemCardCreateShareLinkButton: FunctionComponent<TItemCardCreateShareLinkButtonProps> = ({
  creation,
  itemType,
  onOpenDialog,
}) => {
  const { translate } = useTranslation();
  const { data: collectiblesMetadata } = useGetMetadata(itemconfigurationClient);

  const isMarketplaceAffiliateLinkUiEnabled =
    collectiblesMetadata !== undefined &&
    'isMarketplaceAffiliateLinkUiEnabled' in collectiblesMetadata &&
    collectiblesMetadata.isMarketplaceAffiliateLinkUiEnabled === true;
  const targetId = itemType === Item.Bundle ? creation.bundleId : creation.assetId;

  if (
    !isMarketplaceAffiliateLinkUiEnabled ||
    targetId === undefined ||
    !isEligibleForMarketplaceShareLink(creation)
  ) {
    return null;
  }

  return (
    <TrackedMenuItem onClick={onOpenDialog} itemKey='Action.CreateShareLink'>
      {translate('Action.CreateShareLink')}
    </TrackedMenuItem>
  );
};

export default withTranslation(ItemCardCreateShareLinkButton, [
  TranslationNamespace.ShareLinksManagement,
]);
