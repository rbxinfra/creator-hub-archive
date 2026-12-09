import type { ClaimItem } from '@rbx/client-rights/v1';
import { ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';

/**
 * Returns the IP content id of a claim item's original content when it references a trademark,
 * or undefined when the original content is a Roblox creation or an off-platform link.
 */
const getOriginalTrademarkId = (claimItem?: ClaimItem): string | undefined =>
  claimItem?.content?.contentType === ClaimContentContentTypeEnum.IpContent
    ? claimItem.content.contentId
    : undefined;

export default getOriginalTrademarkId;
