import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import TrackedMenuItem from '../../common/components/TrackedMenuItem';
import type CreationData from '../../common/interfaces/CreationData';
import { useItemShareLinks, useItemShareLinkTarget } from '../hooks/useItemShareLinks';

type TItemCardCopyShareLinkButtonProps = {
  creation: CreationData;
  handleClose: VoidFunction;
};

const ItemCardCopyShareLinkButton: FunctionComponent<TItemCardCopyShareLinkButtonProps> = ({
  creation,
  handleClose,
}) => {
  const { translate } = useTranslation();
  const { enqueue } = useSnackbar();
  const target = useItemShareLinkTarget(creation);
  const { onlyLink } = useItemShareLinks(target);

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

  if (!target || !onlyLink) {
    return null;
  }

  return (
    <TrackedMenuItem
      onClick={copyOnlyLink}
      itemKey='Action.CopyShareLink'
      title={translate('Action.CopyShareLink')}
    />
  );
};

export default withTranslation(ItemCardCopyShareLinkButton, [
  TranslationNamespace.ShareLinksManagement,
]);
