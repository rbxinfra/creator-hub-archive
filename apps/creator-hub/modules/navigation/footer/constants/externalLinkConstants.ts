import { resolveUrl } from '@rbx/env-utils';

export const externalLinks = {
  aboutUsURL: resolveUrl('aboutUsUrl', process.env.targetEnvironment, process.env.buildTarget),
  joinUsURL: resolveUrl('joinUsUrl', process.env.targetEnvironment, process.env.buildTarget),
  termsOfServiceURL: resolveUrl(
    'termsOfServiceUrl',
    process.env.targetEnvironment,
    process.env.buildTarget,
  ),
  privacyPolicyURL: resolveUrl(
    'privacyPolicyUrl',
    process.env.targetEnvironment,
    process.env.buildTarget,
  ),
  accessibilityPolicyURL: resolveUrl(
    'accessibilityPolicyUrl',
    process.env.targetEnvironment,
    process.env.buildTarget,
  ),
  devexPolicyURL: resolveUrl(
    'devexPolicyUrl',
    process.env.targetEnvironment,
    process.env.buildTarget,
  ),
};
