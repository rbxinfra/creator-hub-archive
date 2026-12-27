import { ContentType } from '@rbx/client-content-licensing-api/v1';
import { AccountOwnerTypeEnum } from '@rbx/client-rights/v1';
import groupsClient from '@modules/clients/groups';
import rightsClient from '@modules/clients/rights';
import usersClient from '@modules/clients/users';
import { CreatorType } from '@modules/miscellaneous/common';

export interface AgreementCreator {
  creatorId: number;
  creatorName: string;
  creatorType: CreatorType;
  /** Present when the user or group lookup that resolved the name also returned badge state. */
  hasVerifiedBadge?: boolean;
}

export const getAgreementTargetOwnerType = (
  contentType?: ContentType | null,
): AccountOwnerTypeEnum | undefined =>
  contentType === ContentType.Group
    ? AccountOwnerTypeEnum.RobloxGroup
    : contentType === ContentType.User
      ? AccountOwnerTypeEnum.RobloxUser
      : undefined;

/**
 * Resolves the Roblox handle behind a Rights account owner. The creator's name is
 * supplementary to the rest of the page, so lookup failures resolve to no creator.
 */
export const getAccountOwnerCreator = async (
  ownerId?: string,
  ownerType?: AccountOwnerTypeEnum,
): Promise<AgreementCreator | undefined> => {
  const numericOwnerId = Number(ownerId);
  if (!(numericOwnerId > 0)) {
    return undefined;
  }

  if (ownerType === AccountOwnerTypeEnum.RobloxGroup) {
    const group = await groupsClient.getGroupInfo(numericOwnerId).catch(() => undefined);
    return group?.name
      ? {
          creatorId: numericOwnerId,
          creatorName: group.name,
          creatorType: CreatorType.Group,
          hasVerifiedBadge: group.hasVerifiedBadge === true,
        }
      : undefined;
  }

  if (ownerType === AccountOwnerTypeEnum.RobloxUser) {
    const user = await usersClient.getUserById(numericOwnerId).catch(() => undefined);
    return user?.name
      ? {
          creatorId: numericOwnerId,
          creatorName: user.name,
          creatorType: CreatorType.User,
          hasVerifiedBadge: user.hasVerifiedBadge === true,
        }
      : undefined;
  }

  return undefined;
};

/** Resolves a creator directly from a User or Group agreement target. */
export const getAgreementTargetCreator = (
  contentId?: string | null,
  contentType?: ContentType | null,
): Promise<AgreementCreator | undefined> => {
  const ownerType = getAgreementTargetOwnerType(contentType);
  return getAccountOwnerCreator(contentId ?? undefined, ownerType);
};

/**
 * Resolves the creator behind the agreement's target Rights account. Licenses that
 * target a universe read the creator off the hydrated universe instead; this covers
 * the ones that do not, e.g. Avatar Marketplace.
 */
export const getTargetAccountCreator = async (
  targetAccountId: string,
): Promise<AgreementCreator | undefined> => {
  const account = await rightsClient.getAccount(targetAccountId).catch(() => undefined);
  return getAccountOwnerCreator(account?.ownerId, account?.ownerType);
};
