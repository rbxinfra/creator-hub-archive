import type { FC } from 'react';
import { useState } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ClientSessionDetailsCardsProvider } from '../context/ClientSessionDetailsCardsContext';
import { ClientSessionTimelineProvider } from '../context/ClientSessionTimelineContext';
import useUniverseRelatedSession from '../hooks/useUniverseRelatedSession';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import ClientSessionDetailsDraggableCards from './ClientSessionDetailsDraggableCards';
import ClientSessionTimeline from './ClientSessionTimeline';
import ClientSessionTimelineControls from './ClientSessionTimelineControls';
import ObservabilityInsightMockCard from './ObservabilityInsightMockCard';

/**
 * Rebuilt Client Session details content, gated by `isClientSessionDetailsV2Enabled`.
 *
 * The timeline and logs share the timeline context so scrubbing and scrolling stay in step. Which
 * cards appear, in what order and at what widths, comes from the cards context. The source picker
 * that edits it sits in the page title, outside this tree, and stays in step through the stored
 * layout both read.
 *
 * The Client/Server toggle switches which side of the session the page describes. Client spans the
 * session and marks its client dumps; Server spans the lifetime of the game server the session ran
 * on and marks that job's server captures. Each side has its own layout. Switching keeps the moment selected,
 * since the session ran within its server's lifetime.
 */
export const CLIENT_SESSION_TIMESTAMP_QUERY_PARAM = 'timestamp';

const NON_NEGATIVE_INTEGER_PATTERN = /^\d+$/;

/**
 * Parses a UTC Unix epoch milliseconds `timestamp` query parameter from Next.js `router.query`.
 * Returns `undefined` when absent or not a safe non-negative integer.
 */
export const parseClientSessionTimestampParam = (
  rawTimestamp: string | string[] | undefined,
): number | undefined => {
  const value = (Array.isArray(rawTimestamp) ? rawTimestamp[0] : rawTimestamp)?.trim();
  if (!value || !NON_NEGATIVE_INTEGER_PATTERN.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  // Reject safe integers past JS Date's ±8.64e15 ms range, which throw in Date/Intl formatters.
  return Number.isSafeInteger(parsed) && Number.isFinite(new Date(parsed).getTime())
    ? parsed
    : undefined;
};

const ClientSessionDetailsPageContentV2: FC = () => {
  const router = useRouter();
  const { sessionId, universeId } = useUniverseRelatedSession();
  const initialTimestampMs = router.isReady
    ? parseClientSessionTimestampParam(router.query?.[CLIENT_SESSION_TIMESTAMP_QUERY_PARAM])
    : undefined;
  const [side, setSide] = useState<SessionDetailsSide>(SessionDetailsSide.Client);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const controlsHeading = tPendingTranslation(
    'Controls',
    'Heading above the playback and display controls for a client session timeline.',
    translationKey('Heading.ClientSessionTimelineControls', TranslationNamespace.ServerManagement),
  );

  return (
    <ClientSessionTimelineProvider key={sessionId}>
      <ClientSessionDetailsCardsProvider universeId={universeId} sessionId={sessionId}>
        <div className='flex flex-col gap-xxlarge padding-top-small'>
          <ObservabilityInsightMockCard universeId={universeId} />
          <section className='flex flex-col gap-xlarge'>
            <h2 className='text-heading-small margin-none'>{controlsHeading}</h2>
            {/* No gap: the timeline chart keeps its own spacing above the axis labels. */}
            <div className='flex flex-col'>
              <ClientSessionTimelineControls
                universeId={universeId}
                sessionId={sessionId}
                side={side}
                onSideChange={setSide}
              />
              <ClientSessionTimeline
                universeId={universeId}
                sessionId={sessionId}
                side={side}
                initialTimestampMs={initialTimestampMs}
              />
            </div>
          </section>
          {/* Keyed by side so each side's grid starts fresh rather than animating one side's
              cards into the other's. */}
          <ClientSessionDetailsDraggableCards key={side} side={side} />
        </div>
      </ClientSessionDetailsCardsProvider>
    </ClientSessionTimelineProvider>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionDetailsPageContentV2, [
  TranslationNamespace.ServerManagement,
]);
