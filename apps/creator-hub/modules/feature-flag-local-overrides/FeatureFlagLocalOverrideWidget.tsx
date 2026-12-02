import { useEffect, useState, type FC } from 'react';
import dynamic from 'next/dynamic';
import type { WidgetProps } from '@rbx/flags/widget';
import { generatedFlags } from '@generated/flags/allFlags';
import { initFlagOverrides } from './initFlagOverrides';
import { useFlagContexts } from './useFlagContexts';

const FeatureFlagLocalOverrideWidgetLazy = dynamic<WidgetProps>(
  () => import('@rbx/flags/widget').then(({ FloatingDraggableWidget }) => FloatingDraggableWidget),
  { ssr: false },
);

const FeatureFlagLocalOverrideWidget: FC = () => {
  const [overridesEnabled, setOverridesEnabled] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function resolveOverrides(): Promise<void> {
      try {
        const enabled = await initFlagOverrides();
        if (mounted) {
          setOverridesEnabled(enabled);
        }
      } catch {
        if (mounted) {
          setOverridesEnabled(false);
        }
      }
    }

    void resolveOverrides();

    return () => {
      mounted = false;
    };
  }, []);

  const contexts = useFlagContexts();

  return overridesEnabled ? (
    <FeatureFlagLocalOverrideWidgetLazy flags={generatedFlags} contexts={contexts} />
  ) : null;
};

export default FeatureFlagLocalOverrideWidget;
