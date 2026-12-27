import * as Sentry from '@sentry/nextjs';
import type { SentryBuildOptions } from '@sentry/nextjs';

// NOTE (jcountryman, 10/29/24): Needs an additional export otherwise the
// complaining starts
export function withRobloxSentryConfig<C>(
  nextConfig: C,
  { release = {}, ...sentryOptions }: SentryBuildOptions = {},
): C {
  return Sentry.withSentryConfig(nextConfig, {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    authToken: process.env.SENTRY_AUTH_TOKEN,
    telemetry: false,
    ...sentryOptions,
    // NOTE(jcountryman, 07/28/2023): Upload framework specific sourcemaps.
    // This is needed in conjunction with `ignore` in the `withSentryConfigs`.
    // https://github.com/getsentry/sentry-javascript/issues/5328
    // https://github.com/getsentry/sentry-docs/pull/4827
    widenClientFileUpload: true,
    release: {
      name: process.env.SENTRY_RELEASE,
      ...release,
    },
  });
}
