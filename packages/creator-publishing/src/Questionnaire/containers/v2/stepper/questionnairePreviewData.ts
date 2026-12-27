import type { PreviewSubmissionsResponse } from '../../../clients/experienceQuestionnaire';

export interface PreviewRatingEntry {
  systemName: string;
  regionName: string;
  ratingCode: string;
  ratingLabel: string;
  ageRatingIconUrl: string;
  interactiveElements: string;
  iarcDescriptors: string;
  robloxDescriptors: string[];
}

export interface PreviewPolicy {
  id: string;
  label: string;
}

export type PreviewVersion = Record<string, boolean>;

export const RESTRICTED_MINIMUM_AGE = 18;

export const RESTRICTED_CONTENT_POLICY_URL =
  'https://en.help.roblox.com/hc/en-us/articles/15869919570708-Restricted-Content-Policy';

export const getPreviewRobloxDescriptorNames = (
  preview: PreviewSubmissionsResponse | undefined,
): string[] =>
  preview?.ageRecommendationDetails?.descriptorUsages
    ?.map((usage) => usage.descriptor?.displayName)
    .filter((name): name is string => Boolean(name)) ?? [];

/** IARC ratings from every product, sorted by rating authority. */
export const getSortedPreviewRatings = (
  preview: PreviewSubmissionsResponse | undefined,
): PreviewRatingEntry[] => {
  const robloxDescriptors = getPreviewRobloxDescriptorNames(preview);
  const ratings =
    preview?.robloxProducts?.flatMap(
      (product) =>
        product.iarcProduct?.ratingList?.map((rating) => ({
          systemName: rating.ratingAuthorityShortText ?? '',
          regionName: rating.localizedRegionText ?? '',
          ratingCode: rating.ageRatingShortText ?? '',
          ratingLabel: rating.localizedDisplayText ?? '',
          ageRatingIconUrl: rating.ageRatingIconUrl ?? '',
          interactiveElements:
            rating.interactiveElementList
              ?.map((elem) => elem.localizedDisplayText)
              .filter(Boolean)
              .join(', ') ?? '',
          iarcDescriptors:
            rating.descriptorList
              ?.map((desc) => desc.localizedDisplayText)
              .filter(Boolean)
              .join(', ') ?? '',
          robloxDescriptors,
        })) ?? [],
    ) ?? [];
  return ratings.sort((a, b) => a.systemName.localeCompare(b.systemName));
};

/** Descriptors the creator can toggle with Policy APIs; each one doubles the versions. */
export const getPreviewPolicies = (
  preview: PreviewSubmissionsResponse | undefined,
): PreviewPolicy[] =>
  preview?.referencedContentDescriptors
    ?.filter((contentDescriptor) => contentDescriptor.complianceApiSupported)
    .map((contentDescriptor) => ({
      id: contentDescriptor.displayName ?? '',
      label: contentDescriptor.displayName ?? '',
    })) ?? [];

export const generatePreviewVersions = (policies: PreviewPolicy[]): PreviewVersion[] => {
  const versions: PreviewVersion[] = [];
  for (let i = 0; i < 2 ** policies.length; i += 1) {
    const version: PreviewVersion = {};
    policies.forEach((policy, index) => {
      version[policy.id] = Math.floor(i / 2 ** index) % 2 === 1;
    });
    versions.push(version);
  }
  return versions;
};
