import type { FC } from 'react';
import { ClientSessionTimelineProvider } from '../context/ClientSessionTimelineContext';
import useUniverseRelatedSession from '../hooks/useUniverseRelatedSession';
import ClientSessionTimeline from './ClientSessionTimeline';
import ClientSessionTimelineLogsTable from './ClientSessionTimelineLogsTable';

/**
 * Rebuilt Client Session details content, gated by `isClientSessionDetailsV2Enabled`.
 *
 * Structure only for now: one `<section>` per detail area, stacked vertically. The timeline is an
 * empty chart behind the scrubber until its series is built out. Every section reads its position
 * in the session from the timeline context, so scrubbing and scrolling stay in step.
 */
const ClientSessionDetailsPageContentV2: FC = () => {
  const { sessionId, universeId } = useUniverseRelatedSession();

  return (
    <ClientSessionTimelineProvider>
      <div className='flex flex-col gap-xxlarge padding-top-small'>
        <section>
          <ClientSessionTimeline universeId={universeId} sessionId={sessionId} />
        </section>
        <section>
          <ClientSessionTimelineLogsTable universeId={universeId} sessionId={sessionId} />
        </section>
      </div>
    </ClientSessionTimelineProvider>
  );
};

export default ClientSessionDetailsPageContentV2;
