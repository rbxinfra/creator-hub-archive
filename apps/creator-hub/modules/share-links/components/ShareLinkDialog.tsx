import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import type {
  AffiliateLink,
  CreateAffiliateLinkResponseAffiliateLink,
} from '@rbx/client-affiliate-links-api/v1';
import { withTranslation } from '@rbx/intl';
import { useAffiliateProgram } from '@modules/affiliate-program/providers/AffiliateProgramProvider';
import type { CreatorLinkTarget } from '@modules/clients/creatorLinks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CreatedShareLinkDialog from './CreatedShareLinkDialog';
import CreateShareLinkDialog from './CreateShareLinkDialog';
import EditShareLinkDialog from './EditShareLinkDialog';
import getShareLink from './getShareLink';
import MarketplaceShareLinkDialog from './MarketplaceShareLinkDialog';
import ShareLinkFoundationDialog from './ShareLinkFoundationDialog';
import ShareLinkType from './ShareLinkType';

export type TCreateShareLinkRequestProps = {
  campaignName: string;
  universeId: number;
};

type TShareLinkDialogProps = {
  isOpen: boolean;
  linkType?: ShareLinkType;
  marketplaceTarget?: CreatorLinkTarget & { name?: string };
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
  marketplaceTarget,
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

  const shareLink = useMemo(
    () => (createdAffiliateLink ? getShareLink(createdAffiliateLink) : undefined),
    [createdAffiliateLink],
  );

  const onCreateOrUpdateLinkWrapper = useCallback(
    (link: CreateAffiliateLinkResponseAffiliateLink) => {
      setCreatedAffiliateLink(link);
      onCreateOrUpdateLink(link);
    },
    [onCreateOrUpdateLink, setCreatedAffiliateLink],
  );

  if (isMarketplace) {
    return (
      <MarketplaceShareLinkDialog
        open={isOpen}
        onClose={close}
        lockedTarget={marketplaceTarget}
        // The URL filter's item hasn't been checked yet.
        shouldCheckLockedTarget
      />
    );
  }

  if (shareLink) {
    return (
      <ShareLinkFoundationDialog open={isOpen} onClose={close}>
        <CreatedShareLinkDialog copyLink={copyLink} shareLink={shareLink} close={close} />
      </ShareLinkFoundationDialog>
    );
  }

  return (
    <ShareLinkFoundationDialog open={isOpen} onClose={close}>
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
    </ShareLinkFoundationDialog>
  );
};

export default withTranslation(ShareLinkDialog, [TranslationNamespace.ShareLinksManagement]);
