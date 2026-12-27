import type { DocSiteSearchResponse } from '../../clients/docSiteSearch';
import { SearchDisplayCategory } from '../../clients/docSiteSearchType';

/** What the dialog keeps of its last docs search for search quality: its results' key, and what its response said. */
export interface LastSearched {
  key: string;
  isSemantic: boolean;
  /** The Creator Hub pages query the backend used for the creator (IXP's `hubQueryVersion`). */
  hubQueryVersion?: number;
}

export const lastSearchedFrom = (
  key: string,
  response: Pick<DocSiteSearchResponse, 'isSemantic' | 'hubQueryVersion'>,
): LastSearched => ({
  key,
  isSemantic: !!response.isSemantic,
  hubQueryVersion: response.hubQueryVersion,
});

/**
 * What the search quality tracker is told about the docs search's response, with the results on
 * screen. The Store-only view shows the Store's keyword search, so its results aren't semantic.
 * But the docs search still runs for it, with the Creator Hub pages, so its hub query version is
 * passed in every view: the tracker keeps the highest any response said.
 */
export const searchQualityResponse = (
  lastSearched: LastSearched,
  displayFilter: SearchDisplayCategory | undefined,
): { isSemantic: boolean; hubQueryVersion?: number } => ({
  isSemantic: displayFilter !== SearchDisplayCategory.Store && lastSearched.isSemantic,
  hubQueryVersion: lastSearched.hubQueryVersion,
});
