import UniverseAnalyticsSduiProvider from '@modules/experience-analytics-shared/pages/UniverseAnalyticsSduiProvider';
import EngagementSduiView from './EngagementSduiView';

// Load the host and its view in the same lazy entry, only after the flag resolves on.
export default function EngagementSduiPage() {
  return (
    <UniverseAnalyticsSduiProvider>
      <EngagementSduiView />
    </UniverseAnalyticsSduiProvider>
  );
}
