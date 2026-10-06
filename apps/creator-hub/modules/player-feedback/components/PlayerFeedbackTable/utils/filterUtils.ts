import type { ExperienceReview } from '@rbx/client-player-generated-reviews-service/v1';
import { PlayerFeedbackFilterDimension } from '../types/PlayerFeedbackFilters';

/**
 * Apply frontend filters to reviews
 * @param reviews - Array of reviews to filter
 * @param filterState - Current filter state
 * @returns Filtered array of reviews
 */
const applyFiltersToReviews = (
  reviews: ExperienceReview[],
  filterState: Record<PlayerFeedbackFilterDimension, string[]>,
): ExperienceReview[] => {
  if (!reviews || reviews.length === 0) {
    return [];
  }

  let filteredReviews = reviews;

  if (filterState[PlayerFeedbackFilterDimension.OperatingSystem].length > 0) {
    filteredReviews = filteredReviews.filter((review) =>
      filterState[PlayerFeedbackFilterDimension.OperatingSystem].includes(
        review.metadata.operatingSystemType,
      ),
    );
  }

  if (filterState[PlayerFeedbackFilterDimension.DeviceType].length > 0) {
    filteredReviews = filteredReviews.filter((review) =>
      filterState[PlayerFeedbackFilterDimension.DeviceType].includes(review.metadata.deviceType),
    );
  }

  return filteredReviews;
};

/**
 * Calculate the total count of active filters
 * @param filterState - Current filter state
 * @returns Total count of active filter values
 */
export const getActiveFilterCount = (
  filterState: Record<PlayerFeedbackFilterDimension, string[]>,
): number => {
  return Object.values(filterState).reduce((sum, values) => sum + values.length, 0);
};

/**
 * Check if we have enough filtered data for the next page
 * @param rawData - Raw data array
 * @param filterState - Current filter state
 * @param pageNumber - Current page number
 * @param pageSize - Page size
 * @returns True if we have enough filtered data for the next page
 */
export const hasEnoughFilteredDataForNextPage = (
  rawData: ExperienceReview[],
  filterState: Record<PlayerFeedbackFilterDimension, string[]>,
  pageNumber: number,
  pageSize: number,
): boolean => {
  const filteredData = applyFiltersToReviews(rawData, filterState);
  const nextPageStartIndex = (pageNumber + 1) * pageSize;
  return filteredData.length > nextPageStartIndex;
};

/**
 * Get current page data from filtered data
 * @param rawData - Raw data array
 * @param filterState - Current filter state
 * @param pageNumber - Current page number
 * @param pageSize - Page size
 * @returns Current page data
 */
export const getCurrentPageData = (
  rawData: ExperienceReview[],
  filterState: Record<PlayerFeedbackFilterDimension, string[]>,
  pageNumber: number,
  pageSize: number,
): ExperienceReview[] => {
  const filteredData = applyFiltersToReviews(rawData, filterState);
  if (!filteredData.length) {
    return [];
  }
  const startIndex = pageNumber * pageSize;
  return filteredData.slice(startIndex, startIndex + pageSize);
};
