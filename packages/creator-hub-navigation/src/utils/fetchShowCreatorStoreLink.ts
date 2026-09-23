export const CREATOR_HUB_STORE_BUNDLE = 'creator-hub-store';

const readShowCreatorStoreLink = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null || !('showCreatorStoreLink' in value)) {
    return true;
  }
  return value.showCreatorStoreLink !== false;
};

/**
 * True when Creator Store entry points should render.
 * Fail-open (show) unless Guac explicitly returns false.
 */
export async function fetchShowCreatorStoreLink(guacBasePath: string): Promise<boolean> {
  try {
    const response = await fetch(`${guacBasePath}/v1/bundles/${CREATOR_HUB_STORE_BUNDLE}`, {
      credentials: 'include',
    });
    if (!response.ok) {
      return true;
    }
    return readShowCreatorStoreLink(await response.json());
  } catch {
    return true;
  }
}
