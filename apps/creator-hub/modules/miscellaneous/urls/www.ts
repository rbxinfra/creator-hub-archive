import { resolveUrl } from '@rbx/env-utils';
import { WASM_HASH_PARAM } from '@rbx/wasm-hash';
import Creator from '../common/enums/Creator';

const basePath = `https://www.${process.env.robloxSiteDomain}`;
const baseAdsManagerPath = `https://advertise.${process.env.robloxSiteDomain}`;
export const getUrl = () => basePath;
export const getHomeUrl = () => `${basePath}/home`;
export const getGameDetailsUrl = (rootPlaceId: number) => `${basePath}/games/${rootPlaceId}`;
export const getPlayOnWebUrl = (rootPlaceId: number, wasmJoinId: string) =>
  `${resolveUrl('playRobloxUrl', process.env.targetEnvironment, process.env.buildTarget)}/games/start?placeId=${rootPlaceId}&${WASM_HASH_PARAM}=${wasmJoinId}`;
export const getCatalogUrl = (catalogId: number) => `${basePath}/catalog/${catalogId}`;
export const getBundleUrl = (bundleId: number) => `${basePath}/bundles/${bundleId}`;
export const getLookUrl = (lookId: number) => `${basePath}/looks/${lookId}`;
export const getBadgeUrl = (badgeId: number) => `${basePath}/badges/${badgeId}`;
export const getGamePassUrl = (gamePassId: number) => `${basePath}/game-pass/${gamePassId}`;
export const getDeveloperProductUrl = (universeId: number, productId: number) =>
  `${basePath}/developer-product/${universeId}/product/${productId}`;
export const getGroupUrl = (groupId: number) => `${basePath}/groups/${groupId}`;
export const getCommunitiesUrl = (groupId: number) => `${basePath}/communities/${groupId}`;
export const getUserUrl = (userId: number) => `${basePath}/users/${userId}/profile`;
export const getCreatorUrl = (creatorType: Creator, creatorId: number) => {
  if (creatorType === Creator.Group) {
    return getGroupUrl(creatorId);
  }
  return getUserUrl(creatorId);
};
export const AdsManagerUrl = baseAdsManagerPath;
export const getAdsCampaignDetailsUrl = (campaignId: string, universeId?: number) => {
  const params = new URLSearchParams({ campaignId });
  if (universeId !== undefined && universeId > 0) {
    params.set('universeId', String(universeId));
  }
  return `${baseAdsManagerPath}/manage?${params.toString()}`;
};
export const getSponsorExperienceUrl = (universeId: number) =>
  `${baseAdsManagerPath}?universeId=${universeId}`;
export const getSponsorExperienceCreateUrl = (universeId: number) =>
  `${baseAdsManagerPath}/create?universeId=${universeId}`;
export const getSponsorAvatarItemsUrl = () => `${basePath}/sponsorships/list#!/avatar-items`;
export const getAccountSettingsUrl = () => `${basePath}/my/account#!/info`;
export const getAccountSecurityUrl = () => `${basePath}/my/account#!/security`;
export const getAccountSecurityMethodUrl = (
  display: 'enhanced-protection-program' | 'two-step-verification',
) => `${basePath}/my/account#!/security?display=${display}`;
export const getTermsUrl = () => `${basePath}/info/terms`;
export const getTransactionsUrl = () => `${basePath}/transactions`;
export const getConfigureGroupRevenueSalesUrl = (groupId: number) =>
  `${basePath}/groups/configure?id=${groupId}#!/revenue/sales`;
export const getAppealsPortalUrl = () => `${basePath}/report-appeals#`;
export const getLegacyTransactionsUrl = () => `${basePath}/transactions`;
export const getLegacyGroupTransactionsUrl = (groupId: number) =>
  `${basePath}/groups/configure?id=${groupId}#!/revenue/sales`;
export const getEventUrl = (eventId: string) => `${basePath}/events/${eventId}`;
export const getSupportFormUrl = () => `${basePath}/support`;
export const BUY_ROBUX_CTX_CREATOR_HUB = 'creatorhub';
export const getBuyRobuxUrl = (ctx: string) =>
  `${basePath}/upgrades/robux?ctx=${encodeURIComponent(ctx)}`;
export const getPaymentMethodsUrl = (productId: number) =>
  `${basePath}/upgrades/paymentmethods?ap=${encodeURIComponent(productId)}`;
export const getConfigureGroupRolesUrl = (groupId: string) =>
  `${basePath}/groups/configure?id=${groupId}#!/roles`;
