// Next.js loads this browser entry point before the app starts with either bundler.
// The legacy sentry.client.config.js entry point is only loaded by Webpack.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

;globalThis["_sentryRouteManifest"] = "{\"isrRoutes\":[],\"dynamicRoutes\":[],\"staticRoutes\":[]}";globalThis["_sentryNextJsVersion"] = "16.3.0";import { browserTracingIntegration, captureConsoleIntegration } from '@sentry/nextjs';
import { initClient } from '@rbx/sentry';

const browserTracingIntegrationConfig = {
  integrations: [
    browserTracingIntegration({
      instrumentNavigation: false,
      instrumentPageLoad: false,
    }),
    captureConsoleIntegration({ levels: ['error'] }),
  ],
  tracesSampler: (samplingContext) => {
    if (samplingContext.parentSampled !== undefined) {
      return samplingContext.parentSampled;
    }
    return samplingContext.attributes?.sentryTracingEnabled ? 1 : 0;
  },
};

initClient({
  environment: process.env.targetEnvironment,
  enabled:
    process.env.NODE_ENV !== 'development' &&
    process.env.buildTarget === 'global' &&
    (process.env.targetEnvironment === 'sitetest1' ||
      process.env.targetEnvironment === 'production'),
  release: process.env.sentryRelease,
  dsn: 'https://2c039001a72b4824851c1b3f71ce1f8f@o293668.ingest.sentry.io/5337301',
  allowUrls: [
    /https?:\/\/create\.roblox\.com/,
    /https?:\/\/create\.sitetest1\.robloxlabs\.com/,
    /https?:\/\/assets\.create\.roblox\.com/,
    /https?:\/\/assets\.create\.sitetest1\.robloxlabs\.com/,
  ],
  ...browserTracingIntegrationConfig,
});
