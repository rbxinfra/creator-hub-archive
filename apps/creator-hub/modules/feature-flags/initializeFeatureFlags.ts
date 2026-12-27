import { initFlags } from '@rbx/flags';
import reportFlagEvaluationToSentry from './reportFlagEvaluationToSentry';

let client: ReturnType<typeof initFlags> | undefined;

export default function initializeFeatureFlags(): ReturnType<typeof initFlags> {
  client ??= initFlags({
    // Must match `application-id` in `.github/workflows/feature-flags.yml`.
    applicationId: 'creator-dashboard',
    baseUrl: process.env.bedev2BaseUrl,
    onFlagEvaluated: reportFlagEvaluationToSentry,
  });

  return client;
}
