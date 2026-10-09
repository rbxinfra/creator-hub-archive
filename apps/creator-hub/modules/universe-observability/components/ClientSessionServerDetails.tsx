import type { FC } from 'react';

type ClientSessionServerDetailsProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

/**
 * The server's side of a client session, shown below the timeline when the page is switched to
 * Server. It will lay out its own set of cards the way the client side does; until those cards
 * exist it is an empty container.
 */
const ClientSessionServerDetails: FC<ClientSessionServerDetailsProps> = () => (
  <div data-testid='client-session-server-details' />
);

export default ClientSessionServerDetails;
