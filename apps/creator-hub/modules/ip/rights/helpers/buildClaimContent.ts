import type { ClaimContent } from '@rbx/client-rights/v1';
import { ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';
import type { ContentInfo, TrademarkContentInfo } from '../types/types';
import { getCreatorStoreUrl } from './parseContentUrl';

// Builds a claim content for a create claim request, for either the infringing or the original content. The
// asset version is only sent for Roblox assets; unset means the backend pins a default version at submission. Pass
// includeAssetVersion: false for an original marked as outside Roblox, whose link can still be a Roblox link with a
// version. An rbxassetid:// or legacy /asset/?id= link is sent as its Creator Store page, so the stored url can be
// opened.
const buildClaimContent = (
  content: ContentInfo | TrademarkContentInfo,
  defaultId: string,
  { includeAssetVersion = true }: { includeAssetVersion?: boolean } = {},
): ClaimContent => ({
  claimId: defaultId,
  claimItemId: defaultId,
  contentId: content.myTrademarkContent
    ? content.myTrademarkContent.id
    : content.contentId?.toString(),
  contentType: content.contentType,
  url: getCreatorStoreUrl(content.originalLink) ?? content.originalLink,
  ...(includeAssetVersion &&
    content.contentType === ClaimContentContentTypeEnum.Asset &&
    content.assetVersion !== undefined && { assetVersion: content.assetVersion }),
});

export default buildClaimContent;
