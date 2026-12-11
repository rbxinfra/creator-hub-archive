import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';

/** The most segment rows shown under a metric. */
export const MaxSegmentRowCount = 10;

/** The "Breakdown by" dropdown value that turns the segment rows off. */
export const NoExperimentSegmentationValue = 'none';

/**
 * All dimensions that are supported by segmentation.
 * Commented out Dimensions are planned but not yet supported.
 */
export const ExperimentSegmentationDimensions = [
  RAQIV2Dimension.AgeGroupV2,
  RAQIV2Dimension.Gender,
  // RAQIV2Dimension.AcquisitionSource,
  // RAQIV2Dimension.Country,
  // RAQIV2Dimension.Locale,
  // RAQIV2Dimension.UserSegmentationAccountAge,
  RAQIV2Dimension.IsNewUser,
  RAQIV2Dimension.UserSegmentationPayerStatus,
  // RAQIV2Dimension.UserSegmentationActivationStatus,
  RAQIV2Dimension.UserSegmentationEngagementLevel,
  RAQIV2Dimension.UserSegmentationPlatformSpenderStatus,
  RAQIV2Dimension.UserSegmentationPlatformActivationStatus,
];

/**
 * Segment values left out of the segment rows, by dimension, even when the results have data for
 * them.
 */
const HiddenSegmentValuesByDimension = new Map<RAQIV2Dimension, ReadonlySet<string>>([
  [RAQIV2Dimension.UserSegmentationEngagementLevel, new Set(['Inactive'])],
  [RAQIV2Dimension.UserSegmentationPlatformActivationStatus, new Set(['Lapsed'])],
]);

/** Whether the segment value is left out of the segment rows for the dimension. */
export const isHiddenSegmentValue = (dimension: RAQIV2Dimension, segmentValue: string): boolean =>
  HiddenSegmentValuesByDimension.get(dimension)?.has(segmentValue) ?? false;

export const ExperimentSegmentationDimensionByValue = new Map<string, RAQIV2Dimension>(
  ExperimentSegmentationDimensions.map((dimension) => [dimension, dimension]),
);
