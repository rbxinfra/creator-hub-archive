import type { FunctionComponent } from 'react';
import React from 'react';
import Link from 'next/link';
import type { ClaimItem, ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';
import { ClaimItemSourceEnum } from '@rbx/client-rights/v1';
import { withTranslation } from '@rbx/intl';
import { Thumbnail2d, ReturnPolicy } from '@rbx/thumbnails';
import { Grid, Typography, Link as UILink, PersonIcon } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getGroupUrl, getUserUrl } from '@modules/miscellaneous/urls/www';
import getOriginalTrademarkId from '../../helpers/getOriginalTrademarkId';
import contentTypeToThumbnailType from '../../helpers/getThumbnailType';
import type { ContentDetails } from '../../hooks/useContentDetails';
import { getPrefixedCreatorName } from '../../hooks/useContentDetails';
import TrademarkContentGridById from '../common/TrademarkContentGridById';
import useClaimItemDetailStyles from './useClaimItemDetailStyles';

interface OriginalCreationBlockProps {
  claimItem: ClaimItem;
  translate: (key: string) => string;
  originalContentId: number;
  originalContentType: ClaimContentContentTypeEnum;
  originalContentDetails: ContentDetails;
  isAllegedInfringer: boolean;
}

const getOriginalCreationLabelKey = (isAllegedInfringer: boolean, originalTrademarkId?: string) => {
  if (isAllegedInfringer) {
    return 'Label.ClaimantsCreation';
  }
  return originalTrademarkId !== undefined ? 'Label.MyTrademark' : 'Label.MyCreation';
};

const OriginalCreationBlock: FunctionComponent<OriginalCreationBlockProps> = ({
  claimItem,
  translate,
  originalContentId,
  originalContentType,
  originalContentDetails,
  isAllegedInfringer,
}) => {
  const {
    classes: {
      image,
      container,
      border,
      link,
      blankContainer,
      creationBlock,
      contentBlock,
      contentLink,
    },
  } = useClaimItemDetailStyles();
  const isExternal = claimItem?.source !== ClaimItemSourceEnum.OnRoblox;
  const originalTrademarkId = getOriginalTrademarkId(claimItem);
  const originalContentUrl = claimItem?.content?.url ?? '';

  let claimant: React.JSX.Element;
  if (!isAllegedInfringer) {
    claimant = <div>{translate('Message.ClaimantYou')}</div>;
  } else if (claimItem.account?.ownerType === 'RobloxGroup') {
    claimant = (
      <UILink
        component={Link}
        href={getGroupUrl(Number(claimItem.account?.ownerId))}
        color='inherit'
        target='_blank'>
        {translate('Message.ClaimantGroup')}
      </UILink>
    );
  } else {
    claimant = (
      <UILink
        component={Link}
        href={getUserUrl(Number(claimItem.account?.ownerId))}
        color='inherit'
        target='_blank'>
        {translate('Message.ClaimantCreator')}
      </UILink>
    );
  }

  let contents: React.JSX.Element;
  if (originalTrademarkId !== undefined) {
    contents = (
      <Grid container item XSmall rowSpacing={2}>
        <Grid item XSmall={12} overflow='hidden'>
          <TrademarkContentGridById
            accountId={claimItem.accountId ?? ''}
            trademarkId={originalTrademarkId}
            // IP content can only be read by members of the claimant's account, so alleged
            // infringers see the trademark id instead of a request that would be rejected.
            enabled={!isAllegedInfringer && !!claimItem.accountId}
          />
        </Grid>
        {isAllegedInfringer && (
          <Grid item XSmall={12} overflow='hidden'>
            {claimant}
          </Grid>
        )}
      </Grid>
    );
  } else if (isExternal) {
    contents = (
      <Grid container item XSmall rowSpacing={2}>
        <Grid item XSmall={12} container>
          <div className={isAllegedInfringer ? blankContainer : `${blankContainer} ${border}`}>
            <PersonIcon className={link} />
          </div>
        </Grid>
        <Grid container item rowSpacing={1} XSmall={12}>
          <Grid item XSmall={12} overflow='hidden'>
            <Typography variant='body2' color='inherit'>
              {translate('Label.OffPlatformCreation')}
            </Typography>
          </Grid>
          <Grid item XSmall={12} overflow='hidden'>
            {claimant}
          </Grid>
        </Grid>
      </Grid>
    );
  } else {
    contents = (
      <Grid container item XSmall rowSpacing={2}>
        <Grid item XSmall={12}>
          <Thumbnail2d
            imgClassName={image}
            targetId={originalContentId}
            skeletonVariant='rectangular'
            type={contentTypeToThumbnailType(originalContentType)}
            alt={translate('Label.ContentPreview')}
            containerClass={isAllegedInfringer ? container : `${container}  ${border}`}
            returnPolicy={ReturnPolicy.PlaceHolder}
            includeBackground
          />
        </Grid>

        <Grid container item rowSpacing={1} XSmall={12} className={contentBlock}>
          <Grid item XSmall={12} className={contentLink}>
            <UILink component={Link} href={originalContentUrl} color='inherit' target='_blank'>
              {originalContentDetails.contentName || translate('Label.OffPlatformCreation')}
            </UILink>
          </Grid>
          <Grid item XSmall={12}>
            <UILink
              component={Link}
              href={getUserUrl(Number(originalContentDetails.creatorId))}
              color='inherit'
              target='_blank'>
              {getPrefixedCreatorName(
                originalContentDetails.creatorType,
                originalContentDetails.creatorName,
              )}
            </UILink>
          </Grid>
        </Grid>
      </Grid>
    );
  }

  return (
    <Grid XSmall rowSpacing={2} container item className={creationBlock}>
      <Grid item XSmall={12}>
        <Typography variant='body2' color='secondary'>
          {translate(getOriginalCreationLabelKey(isAllegedInfringer, originalTrademarkId))}
        </Typography>
      </Grid>
      {contents}
    </Grid>
  );
};
export default withTranslation(OriginalCreationBlock, [TranslationNamespace.RightsPortal]);
