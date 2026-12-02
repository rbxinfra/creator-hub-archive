import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';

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
  // RAQIV2Dimension.UserSegmentationEngagementLevel,
  RAQIV2Dimension.UserSegmentationPlatformSpenderStatus,
  // RAQIV2Dimension.UserSegmentationPlatformActivationStatus,
];

export const ExperimentSegmentationDimensionByValue = new Map<string, RAQIV2Dimension>(
  ExperimentSegmentationDimensions.map((dimension) => [dimension, dimension]),
);
