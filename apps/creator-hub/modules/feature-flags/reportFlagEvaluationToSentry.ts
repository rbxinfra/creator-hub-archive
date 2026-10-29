import { getClient } from '@sentry/nextjs';
import type { FeatureFlagsIntegration } from '@sentry/nextjs';
import type { TFlagEvaluation } from '@rbx/flags';

export default function reportFlagEvaluationToSentry({
  namespace,
  name,
  value,
}: TFlagEvaluation): void {
  // Sentry's native feature-flag integration only records boolean values.
  if (typeof value !== 'boolean') {
    return;
  }

  const integration = getClient()?.getIntegrationByName<FeatureFlagsIntegration>('FeatureFlags');
  if (!integration) {
    return;
  }

  // Sentry rejects '/' in flag names during ingestion, even though the SDK accepts it.
  integration.addFeatureFlag(`${namespace}.${name}`, value);
}
