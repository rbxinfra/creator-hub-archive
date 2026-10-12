import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import NextLink from 'next/link';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import ShareLinksSubTab from '@modules/analytics-home-page/ShareLinksTab/ShareLinksSubTab';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { CreatorLink } from '@modules/clients/creatorLinks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import CreatedShareLinkDialog from './CreatedShareLinkDialog';
import type { TCreateMarketplaceShareLinkDialogProps } from './CreateMarketplaceShareLinkDialog';
import CreateMarketplaceShareLinkDialog from './CreateMarketplaceShareLinkDialog';
import ShareLinkFoundationDialog from './ShareLinkFoundationDialog';

type TMarketplaceShareLinkDialogProps = {
  open: boolean;
  onClose: VoidFunction;
  lockedTarget?: TCreateMarketplaceShareLinkDialogProps['lockedTarget'];
  linkToShareLinksPage?: boolean;
};

type TMarketplaceShareLinkDialogContentProps = Omit<TMarketplaceShareLinkDialogProps, 'open'>;

const MarketplaceShareLinkDialogContent: FunctionComponent<
  TMarketplaceShareLinkDialogContentProps
> = ({ onClose, lockedTarget, linkToShareLinksPage = false }) => {
  const { translate, translateWithNamespace } = useTranslation();
  const group = useCurrentGroup();
  const { enqueue } = useSnackbar();
  const [createdShareUrl, setCreatedShareUrl] = useState<string>();

  const onCreateLink = useCallback(
    (link: CreatorLink) => {
      if (link.shareUrl) {
        setCreatedShareUrl(link.shareUrl);
      } else {
        onClose();
      }
    },
    [onClose],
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

  const shareLinksPageUrl = `${dashboard.getUrl(
    group ? String(group.id) : undefined,
    undefined,
    'ShareLink',
  )}&${AnalyticsQueryParams.ShareLinksTab}=${ShareLinksSubTab.MarketplaceLinks}`;

  return createdShareUrl ? (
    <CreatedShareLinkDialog
      shareLink={createdShareUrl}
      copyLink={copyLink}
      close={onClose}
      isMarketplaceLink
      secondaryAction={
        linkToShareLinksPage && (
          <Button asChild variant='Standard' size='Medium'>
            <NextLink href={shareLinksPageUrl} onClick={onClose}>
              {translateWithNamespace(
                TranslationNamespace.ShareLinkAnalytics,
                'Label.ViewShareLinksV2',
              )}
            </NextLink>
          </Button>
        )
      }
    />
  ) : (
    <CreateMarketplaceShareLinkDialog
      onCreateLink={onCreateLink}
      close={onClose}
      lockedTarget={lockedTarget}
    />
  );
};

const MarketplaceShareLinkDialog: FunctionComponent<TMarketplaceShareLinkDialogProps> = ({
  open,
  ...contentProps
}) => {
  // Reset on open rather than on close, so the created link stays visible while closing.
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSession((current) => current + 1);
    }
  }

  return (
    <ShareLinkFoundationDialog open={open} onClose={contentProps.onClose}>
      <MarketplaceShareLinkDialogContent key={session} {...contentProps} />
    </ShareLinkFoundationDialog>
  );
};

export default withTranslation(MarketplaceShareLinkDialog, [
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.ShareLinkAnalytics,
]);
