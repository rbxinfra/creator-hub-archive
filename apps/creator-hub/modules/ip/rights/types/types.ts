import type {
  ClaimContentContentTypeEnum,
  ClaimItemDiscoveredFromEnum,
  ClaimItemSourceEnum,
  IPContent,
} from '@rbx/client-rights/v1';
import type { Doc } from '@modules/miscellaneous/components/uploaders/components/MultiDocumentUploader/MultiDocumentUploader';

export type ItemInfo = { itemId: number; itemType: ClaimContentContentTypeEnum };

export enum ClaimContentRole {
  Infringing = 'infringing',
  Original = 'original',
}

type ContentInfoBase = {
  contentType: ClaimContentContentTypeEnum;
  originalLink: string;
};

/** Stores standard asset IP content as original creation. */
export type ContentInfo = ContentInfoBase & {
  contentId: number;
  /** Asset version from the link; unset means the backend pins a default version at submission. */
  assetVersion?: number;
  myTrademarkContent?: never;
};

/** Stores trademark IP content as original creation. */
export type TrademarkContentInfo = ContentInfoBase & {
  contentId?: never;
  assetVersion?: never;
  myTrademarkContent: IPContent;
};

type RequestBase = {
  creationSource: ClaimItemSourceEnum;
  infringingContent: ContentInfo;
  description: string;
  supportingFiles: Doc[];
  key: string;
  discoveredFrom: ClaimItemDiscoveredFromEnum;
};

/** A removal request whose original content can be either asset or trademark content. */
export type TakedownRequest = RequestBase & {
  myContent?: ContentInfo | TrademarkContentInfo;
};

/** A claim request whose original content can be either asset or trademark content. */
export type ClaimRequest = TakedownRequest;
