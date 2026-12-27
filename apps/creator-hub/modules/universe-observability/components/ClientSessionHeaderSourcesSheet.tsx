import type { FC } from 'react';
import { ClientSessionDetailsCardsProvider } from '../context/ClientSessionDetailsCardsContext';
import ClientSessionDetailsEditSourcesSheet from './ClientSessionDetailsEditSourcesSheet';

type ClientSessionHeaderSourcesSheetProps = {
  readonly universeId: number;
  readonly sessionId: string;
};

/**
 * The source picker as it sits in the page title. The title is rendered outside the page content,
 * so the sheet brings its own cards provider; both providers read and write the same stored layout,
 * which keeps them in step.
 *
 * Kept in its own module so the title can load it lazily: the cards provider pulls in the whole card
 * catalog, which the session browser — whose title is the same component — never shows.
 */
const ClientSessionHeaderSourcesSheet: FC<ClientSessionHeaderSourcesSheetProps> = ({
  universeId,
  sessionId,
}) => (
  <ClientSessionDetailsCardsProvider universeId={universeId} sessionId={sessionId}>
    <ClientSessionDetailsEditSourcesSheet />
  </ClientSessionDetailsCardsProvider>
);

export default ClientSessionHeaderSourcesSheet;
