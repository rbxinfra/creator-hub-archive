import type { FC } from 'react';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ClientSessionDetailsCardsProvider } from '../context/ClientSessionDetailsCardsContext';
import { ClientSessionTimelineProvider } from '../context/ClientSessionTimelineContext';
import useUniverseRelatedSession from '../hooks/useUniverseRelatedSession';
import ClientSessionDetailsDraggableCards from './ClientSessionDetailsDraggableCards';
import ClientSessionDetailsEditSourcesSheet from './ClientSessionDetailsEditSourcesSheet';
import ClientSessionTimeline from './ClientSessionTimeline';

/**
 * Rebuilt Client Session details content, gated by `isClientSessionDetailsV2Enabled`.
 *
 * The timeline and logs share the timeline context so scrubbing and scrolling stay in step. Which
 * cards appear, in what order and at what widths, is shared through the cards context, so the
 * source picker and the cards themselves are two views of one arrangement. Dump charts use mocked
 * data until their client session endpoints are connected.
 */
const ClientSessionDetailsPageContentV2: FC = () => {
  const { sessionId, universeId } = useUniverseRelatedSession();

  return (
    <ClientSessionTimelineProvider>
      <ClientSessionDetailsCardsProvider universeId={universeId} sessionId={sessionId}>
        <div className='flex flex-col gap-xxlarge padding-top-small'>
          <section className='flex items-center gap-large'>
            <div className='min-width-0 grow basis-0'>
              <ClientSessionTimeline universeId={universeId} sessionId={sessionId} />
            </div>
            <div className='shrink-0'>
              <ClientSessionDetailsEditSourcesSheet />
            </div>
          </section>
          <ClientSessionDetailsDraggableCards />
        </div>
      </ClientSessionDetailsCardsProvider>
    </ClientSessionTimelineProvider>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionDetailsPageContentV2, [
  TranslationNamespace.ServerManagement,
]);
