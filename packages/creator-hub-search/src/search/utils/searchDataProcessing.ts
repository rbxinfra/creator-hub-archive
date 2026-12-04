import { isDeprecatedTag } from '../../apiReference/page/sharedUI/utils/tagUtils';
import type { DocSiteSearchResponse } from '../../clients/docSiteSearch';
import {
  getTranslatedCategoryDisplayText,
  getCategoryTranslationLabels,
} from '../../clients/docSiteSearch';
import { DocumentationContentType } from '../../clients/docSiteSearchType';
import { NavigationTypeRaw } from '../../utilities/pageBuild/types/NavigationRaw';
import { parseTitleBreadcrumb } from '../searchListItemUtils';
import type { TCategorizedSearchListItems, TSearchListItem } from '../types/SearchListItem';
import type { TCategorizedSearchResults, TSearchResult } from '../types/SearchResult';

export const processCreatorSearchResponse = (
  response: DocSiteSearchResponse,
  translate: (key: string, args?: Record<string, string>) => string,
): TSearchResult[] => {
  if (!response.results) {
    return [];
  }
  return response.results.map((result) => ({
    searchSessionId: response.searchSessionId ?? '',
    // an empty highlightedTitle falls back to title
    title: result.highlightedTitle || result.title || '',
    // an empty highlighted summary falls back to displayedSummary
    description: result.highlightedDisplayedSummary || result.displayedSummary || '',
    url: result.url ?? '',
    category: getTranslatedCategoryDisplayText(result, translate) ?? '',
    documentationContentType: result.documentationContentType,
    documentationSubType: result.documentationSubType,
    documentationThirdType: result.documentationThirdType,
    categoryTranslationLabels: getCategoryTranslationLabels(result),
    deprecated:
      ((result.documentationContentType === DocumentationContentType.LuaAPI ||
        result.documentationContentType === DocumentationContentType.CloudAPI) &&
        result.tags?.some(isDeprecatedTag)) ??
      false,
    isSemantic: response.isSemantic ?? false,
    isQueryUnderstandApplied: response.isQueryUnderstandApplied,
    createdAtUtc: result.createdAtUtc ?? '',
    updatedAtUtc: result.updatedAtUtc ?? '',
    views: result.views,
    clicks: result.clicks,
    author: result.author,
    entityId: result.entityId,
    breadcrumb: result.breadcrumb ?? '',
    experienceName: result.experienceName,
    creatorName: result.creatorName,
  }));
};

export interface ProcessedSearchData {
  resultsByContentType: TCategorizedSearchResults;
  searchListItems: TCategorizedSearchListItems;
  numberOfCategories: number;
  numberOfItems: number;
  maxItemsPerCategory?: number;
}

const convertToSearchListItems = (results: TSearchResult[]): TSearchListItem[] => {
  return results.map((result) => {
    const contentType = result.documentationContentType;
    let type: NavigationTypeRaw;
    if (contentType === DocumentationContentType.LuaAPI) {
      type = NavigationTypeRaw.EngineAPI;
    } else if (contentType === DocumentationContentType.CloudAPI) {
      type = NavigationTypeRaw.CloudAPI;
    } else if (contentType === DocumentationContentType.DevForum) {
      type = NavigationTypeRaw.Forum;
    } else if (contentType === DocumentationContentType.Video) {
      type = NavigationTypeRaw.Videos;
    } else if (contentType === DocumentationContentType.Article) {
      type = NavigationTypeRaw.Markdown;
    } else {
      // Default to Markdown for unknown/null content types
      type = NavigationTypeRaw.Markdown;
    }

    const isCreatorHub = contentType === DocumentationContentType.CreatorHub;

    // For CreatorHub items the title may contain breadcrumb segments
    // (e.g. " Analytics / Custom Events"). Parse into display title + breadcrumb,
    // preferring the title-derived breadcrumb and falling back to the index breadcrumb field.
    const { displayTitle, hubBreadcrumb: titleBreadcrumb } = isCreatorHub
      ? parseTitleBreadcrumb(result.title)
      : { displayTitle: result.title, hubBreadcrumb: undefined };

    const entityName = isCreatorHub ? result.experienceName : undefined;
    const hubBreadcrumb = isCreatorHub
      ? // an empty breadcrumb maps to undefined
        (titleBreadcrumb ?? (result.breadcrumb || undefined))
      : undefined;
    const authorName = isCreatorHub ? result.creatorName : undefined;

    return {
      ...result,
      title: displayTitle,
      translatedCategoryDisplayText: result.category, // TODO: Search Package. Update to correct Logic
      id: result.url,
      path: result.url,
      resultRef: result,
      type,
      createdAtUtc: result.createdAtUtc,
      updatedAtUtc: result.updatedAtUtc,
      entityName,
      hubBreadcrumb,
      authorName,
    };
  });
};

/**
 * Processes search results by grouping them into content type categories
 * and optionally limiting the number of results per category.
 *
 * @param searchResults - Raw search results to process
 * @param maxResultsPerCategory - Max results per category in grouped views.
 *   Pass a number to limit (e.g. 4 for All state, 3 for Learn+docs).
 *   Pass undefined to show all results (e.g. when a specific category is selected).
 */
export const processSearchResults = (
  searchResults: TSearchResult[],
  maxResultsPerCategory?: number,
): ProcessedSearchData => {
  // Group search results by content type, keeping the order each type first appears in
  const allResultsByContentType: TCategorizedSearchResults = {};
  const contentTypes: DocumentationContentType[] = [];
  for (const result of searchResults) {
    const contentType = result.documentationContentType ?? DocumentationContentType.Article;
    const existing = allResultsByContentType[contentType];
    if (existing) {
      existing.push(result);
    } else {
      allResultsByContentType[contentType] = [result];
      contentTypes.push(contentType);
    }
  }

  const numberOfCategories = contentTypes.length;
  const maxItemsPerCategory =
    maxResultsPerCategory != null && numberOfCategories > 1 ? maxResultsPerCategory : undefined;

  // limit cardinality of each category to maxResultsPerCategory, and convert results to list items
  const resultsByContentType: TCategorizedSearchResults = {};
  const searchListItems: TCategorizedSearchListItems = {};
  let numberOfItems = 0;
  for (const contentType of contentTypes) {
    const results = (allResultsByContentType[contentType] ?? []).slice(0, maxItemsPerCategory);
    resultsByContentType[contentType] = results;
    searchListItems[contentType] = convertToSearchListItems(results);
    numberOfItems += results.length;
  }

  return {
    resultsByContentType,
    searchListItems,
    numberOfCategories,
    numberOfItems,
  };
};
