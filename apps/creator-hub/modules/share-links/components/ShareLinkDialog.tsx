import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import type {
  AffiliateLink,
  CreateAffiliateLinkResponseAffiliateLink,
} from '@rbx/client-affiliate-links-api/v1';
import { withTranslation } from '@rbx/intl';
import { Dialog } from '@rbx/ui';
import { useAffiliateProgram } from '@modules/affiliate-program/providers/AffiliateProgramProvider';
import type { CreatorLink } from '@modules/clients/creatorLinks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CreatedShareLinkDialog from './CreatedShareLinkDialog';
import CreateMarketplaceShareLinkDialog from './CreateMarketplaceShareLinkDialog';
import CreateShareLinkDialog from './CreateShareLinkDialog';
import EditShareLinkDialog from './EditShareLinkDialog';
import getShareLink from './getShareLink';
import ShareLinkType from './ShareLinkType';

export type TCreateShareLinkRequestProps = {
  campaignName: string;
  universeId: number;
};

type TShareLinkDialogProps = {
  isOpen: boolean;
  linkType?: ShareLinkType;
  createdMarketplaceShareUrl?: string;
  onCreateMarketplaceLink?: (link: CreatorLink) => void;
  close: VoidFunction;
  copyLink: (link: string) => void;
  onCreateOrUpdateLink: (link: CreateAffiliateLinkResponseAffiliateLink) => void;
  getUniverseId: (universeId: number) => Promise<number | null>;
  existingAffiliateLink?: AffiliateLink;
  createdAffiliateLink?: CreateAffiliateLinkResponseAffiliateLink;
  setCreatedAffiliateLink: React.Dispatch<
    React.SetStateAction<CreateAffiliateLinkResponseAffiliateLink | undefined>
  >;
};

const ShareLinkDialog: FunctionComponent<TShareLinkDialogProps> = ({
  isOpen,
  linkType = ShareLinkType.Experience,
  createdMarketplaceShareUrl,
  onCreateMarketplaceLink,
  close,
  getUniverseId,
  copyLink,
  onCreateOrUpdateLink,
  existingAffiliateLink,
  createdAffiliateLink,
  setCreatedAffiliateLink,
}) => {
  const { creatorMetadata } = useAffiliateProgram();

  const isMarketplace = linkType === ShareLinkType.Marketplace;

  const shareLink = useMemo(() => {
    if (isMarketplace) {
      return createdMarketplaceShareUrl;
    }
    if (createdAffiliateLink) {
      return getShareLink(createdAffiliateLink);
    }
    return undefined;
  }, [createdAffiliateLink, createdMarketplaceShareUrl, isMarketplace]);

  const onCreateOrUpdateLinkWrapper = useCallback(
    (link: CreateAffiliateLinkResponseAffiliateLink) => {
      setCreatedAffiliateLink(link);
      onCreateOrUpdateLink(link);
    },
    [onCreateOrUpdateLink, setCreatedAffiliateLink],
  );

  if (shareLink) {
    return (
      <Dialog open={isOpen} maxWidth='Medium' fullWidth onClose={close}>
        <CreatedShareLinkDialog
          copyLink={copyLink}
          shareLink={shareLink}
          close={close}
          isMarketplaceLink={isMarketplace}
        />
      </Dialog>
    );
  }

  if (isMarketplace) {
    return (
      <Dialog open={isOpen} maxWidth='Medium' fullWidth onClose={close}>
        <CreateMarketplaceShareLinkDialog
          onCreateLink={onCreateMarketplaceLink ?? close}
          close={close}
        />
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} maxWidth='Medium' fullWidth onClose={close}>
      {existingAffiliateLink ? (
        <EditShareLinkDialog
          affiliateLink={existingAffiliateLink}
          getUniverseId={getUniverseId}
          onEditLink={onCreateOrUpdateLinkWrapper}
          close={close}
          isAllowedToCreateForAnyExperience={
            creatorMetadata?.isAllowedToCreateForAnyExperience === true
          }
        />
      ) : (
        <CreateShareLinkDialog
          getUniverseId={getUniverseId}
          onCreateLink={onCreateOrUpdateLinkWrapper}
          close={close}
          isAllowedToCreateForAnyExperience={
            creatorMetadata?.isAllowedToCreateForAnyExperience === true
          }
        />
      )}
    </Dialog>
  );
};

export default withTranslation(ShareLinkDialog, [TranslationNamespace.ShareLinksManagement]);
