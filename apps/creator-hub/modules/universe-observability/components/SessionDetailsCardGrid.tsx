import { useCallback, useMemo, type ComponentProps, type FC } from 'react';
import CardGrid from '../card-grid/components/CardGrid';
import useServerJobDetails from '../hooks/useServerJobDetails';
import type {
  ClientSessionDetailsCardDefinition,
  ClientSessionDetailsCardRenderProps,
} from './ClientSessionDetailsCardCatalog';

type Props = Omit<ComponentProps<typeof CardGrid>, 'renderCard'> & {
  readonly catalog: readonly ClientSessionDetailsCardDefinition[];
  readonly cardContext: Omit<ClientSessionDetailsCardRenderProps, 'titleLabel'>;
};

/** Both routes render their cards from the same catalog; each owns its layout preferences. */
const SessionDetailsCardGrid: FC<Props> = ({ catalog, cardContext, ...gridProps }) => {
  const renderCard = useCallback(
    (id: string) => {
      const definition = catalog.find((card) => card.id === id);
      if (!definition) {
        return null;
      }
      const { Component, titleLabel } = definition;
      return <Component {...cardContext} titleLabel={titleLabel} />;
    },
    [cardContext, catalog],
  );
  return <CardGrid {...gridProps} renderCard={renderCard} />;
};

type ServerJobCardGridProps = Omit<Props, 'cardContext'> & {
  readonly universeId: number | undefined;
  readonly sessionId?: string;
  readonly jobId?: string;
};

/** Resolve the job once for the grid, whether it came from the route or an associated session. */
export const ServerJobCardGrid: FC<ServerJobCardGridProps> = ({
  universeId,
  sessionId,
  jobId: routeJobId,
  ...gridProps
}) => {
  const {
    jobId,
    placeId,
    data: server,
    isError: isServerError,
    isPending: isServerPending,
  } = useServerJobDetails({ universeId, sessionId, jobId: routeJobId });
  const serverStartTimestampMs = server?.createTime.getTime();
  const cardContext = useMemo(
    () => ({
      universeId,
      sessionId,
      jobId,
      placeId,
      isServerError,
      isServerPending,
      serverStartTimestampMs,
    }),
    [universeId, sessionId, jobId, placeId, isServerError, isServerPending, serverStartTimestampMs],
  );
  // The timeline displays the identity loading/error state. Don't fall back to client captures.
  return jobId ? <SessionDetailsCardGrid {...gridProps} cardContext={cardContext} /> : null;
};

export default SessionDetailsCardGrid;
