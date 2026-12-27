import englishMetaJson from '../../../../public/metadata/en-US/CreatorDashboard.Landing.json';

const ASSET_BASE_PATH = `${process.env.assetPathPrefix}/landing`;
const OPEN_GRAPH_BASE_PATH = `${process.env.assetPathPrefix}/opengraph`;

export const landingOpenGraphImagePath = `${OPEN_GRAPH_BASE_PATH}/landing_og_image.jpg`;

export const studioImagePath = `${ASSET_BASE_PATH}/studio.webp`;
export const backDropPath = `${ASSET_BASE_PATH}/back_drop.webp`;

export const globalNetworkPath = `${ASSET_BASE_PATH}/global_network.webp`;
export const avatarProfilesPath = `${ASSET_BASE_PATH}/avatar_profiles.webp`;
export const makingPath = `${ASSET_BASE_PATH}/making.webp`;

// Intrinsic pixel sizes of the source files above, so the browser can reserve
// layout space before each image decodes.
export const backDropDimensions = { width: 1920, height: 1080 };
export const studioImageDimensions = { width: 1684, height: 938 };
export const globalNetworkDimensions = { width: 1500, height: 563 };
export const avatarProfilesDimensions = { width: 587, height: 180 };
export const makingDimensions = { width: 1920, height: 500 };

export const metadataJson = englishMetaJson;
