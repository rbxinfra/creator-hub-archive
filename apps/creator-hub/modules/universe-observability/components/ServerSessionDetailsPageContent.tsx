import type { FC } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ClientSessionTimelineProvider } from '../context/ClientSessionTimelineContext';
import useClientSessionDetailsCardLayout from '../hooks/useClientSessionDetailsCardLayout';
import useUniverseRelatedServerJob from '../hooks/useUniverseRelatedServerJob';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import { useClientSessionDetailsCardCatalog } from './ClientSessionDetailsCardCatalog';
import {
  CLIENT_SESSION_TIMESTAMP_QUERY_PARAM,
  parseClientSessionTimestampParam,
} from './ClientSessionDetailsPageContentV2';
import ClientSessionTimeline from './ClientSessionTimeline';
import ClientSessionTimelineControls from './ClientSessionTimelineControls';
import { ServerJobCardGrid } from './SessionDetailsCardGrid';

/**
 * Dedicated server session observability page, addressed by server `jobId` (with optional
 * `?timestamp=<utc-epoch-ms>` deep-linking). Mirrors Client Session Details V2 without the
 * Client/Server switcher or Edit Sources drawer, showing Server MicroProfiler, Scene analysis,
 * Server logs, and Players.
 */
const ServerSessionDetailsPageContent: FC = () => {
  const router = useRouter();
  const { jobId, universeId } = useUniverseRelatedServerJob();
  const initialTimestampMs = router.isReady
    ? parseClientSessionTimestampParam(router.query?.[CLIENT_SESSION_TIMESTAMP_QUERY_PARAM])
    : undefined;

  const { translate } = useTranslationWrapper(useTranslation());
  const controlsHeading = translate(
    translationKey('Heading.ClientSessionTimelineControls', TranslationNamespace.ServerManagement),
  );
  const gridLabel = translate(
    translationKey(
      'Label.ClientSessionServerDraggableDetails',
      TranslationNamespace.ServerManagement,
    ),
  );
  const catalog = useClientSessionDetailsCardCatalog()[SessionDetailsSide.Server];
  const { layout, commitLayout } = useClientSessionDetailsCardLayout({ catalog });

  return (
    <ClientSessionTimelineProvider key={jobId}>
      <div className='flex flex-col gap-xxlarge padding-top-small'>
        <section className='flex flex-col gap-xlarge'>
          <h2 className='text-heading-small margin-none'>{controlsHeading}</h2>
          {/* No gap: the timeline chart keeps its own spacing above the axis labels. */}
          <div className='flex flex-col'>
            <ClientSessionTimelineControls universeId={universeId} jobId={jobId} />
            <ClientSessionTimeline
              universeId={universeId}
              jobId={jobId}
              initialTimestampMs={initialTimestampMs}
            />
          </div>
        </section>
        <ServerJobCardGrid
          catalog={catalog}
          universeId={universeId}
          jobId={jobId}
          layout={layout}
          onLayoutChange={commitLayout}
          label={gridLabel}
        />
      </div>
    </ClientSessionTimelineProvider>
  );
};

export default withNamespaceSwitchedTranslation(ServerSessionDetailsPageContent, [
  TranslationNamespace.ServerManagement,
]);
