import type { FunctionComponent } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { getMarketplaceShareLinksUrl } from '@modules/share-links/utils/marketplaceShareLinksUrl';
import TrackedMenuItem from '../../common/components/TrackedMenuItem';
import type CreationData from '../../common/interfaces/CreationData';
import { useItemShareLinks, useItemShareLinkTarget } from '../hooks/useItemShareLinks';

type TItemCardCreateShareLinkButtonProps = {
  creation: CreationData;
  onOpenDialog: VoidFunction;
  handleClose: VoidFunction;
};

const ItemCardCreateShareLinkButton: FunctionComponent<TItemCardCreateShareLinkButtonProps> = ({
  creation,
  onOpenDialog,
  handleClose,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const group = useCurrentGroup();
  const target = useItemShareLinkTarget(creation);
  const { hasSeveralLinks } = useItemShareLinks(target);

  if (!target) {
    return null;
  }

  return (
    <>
      <TrackedMenuItem
        onClick={onOpenDialog}
        itemKey='Action.CreateShareLink'
        title={translate('Action.CreateShareLink')}
      />
      {hasSeveralLinks && (
        <TrackedMenuItem
          href={getMarketplaceShareLinksUrl(group?.id, target)}
          onClick={handleClose}
          itemKey='Label.ViewShareLinks'
          title={translateWithNamespace(
            TranslationNamespace.ShareLinkAnalytics,
            'Label.ViewShareLinks',
          )}
        />
      )}
    </>
  );
};

export default withTranslation(ItemCardCreateShareLinkButton, [
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.ShareLinkAnalytics,
]);
