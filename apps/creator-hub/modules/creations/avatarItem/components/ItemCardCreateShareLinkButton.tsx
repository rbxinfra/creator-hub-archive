import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import NextLink from 'next/link';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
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
  const { enqueue } = useSnackbar();
  const group = useCurrentGroup();
  const target = useItemShareLinkTarget(creation);
  const { links, hasMoreLinks } = useItemShareLinks(target);

  const onlyLink = links.length === 1 && !hasMoreLinks ? links[0] : undefined;
  const hasSeveralLinks = links.length > 1 || hasMoreLinks;

  const copyOnlyLink = useCallback(() => {
    if (onlyLink) {
      void navigator.clipboard.writeText(onlyLink.shareUrl);
      enqueue({
        message: translate('Label.CopiedToClipboard'),
        autoHide: true,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
      });
    }
    handleClose();
  }, [enqueue, handleClose, onlyLink, translate]);

  if (!target) {
    return null;
  }

  return (
    <>
      <TrackedMenuItem onClick={onOpenDialog} itemKey='Action.CreateShareLink'>
        {translate('Action.CreateShareLink')}
      </TrackedMenuItem>
      {onlyLink && (
        <TrackedMenuItem onClick={copyOnlyLink} itemKey='Action.CopyShareLink'>
          {translate('Action.CopyShareLink')}
        </TrackedMenuItem>
      )}
      {hasSeveralLinks && (
        <TrackedMenuItem
          component={NextLink}
          href={getMarketplaceShareLinksUrl(group?.id, target)}
          onClick={handleClose}
          itemKey='Label.ViewShareLinks'>
          {translateWithNamespace(TranslationNamespace.ShareLinkAnalytics, 'Label.ViewShareLinks')}
        </TrackedMenuItem>
      )}
    </>
  );
};

export default withTranslation(ItemCardCreateShareLinkButton, [
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.ShareLinkAnalytics,
]);
