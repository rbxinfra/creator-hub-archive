import { createContext, useContext, type ReactElement, type ReactNode } from 'react';
import type { CreatorWalletsClient } from './client';

const CreatorWalletsContext = createContext<CreatorWalletsClient | null>(null);

export interface CreatorWalletsProviderProps {
  client: CreatorWalletsClient;
  children?: ReactNode;
}

/**
 * Supplies the Creator Wallets client to every hook and component in the
 * package. Mount it above anything that calls one of the `use*` hooks.
 *
 * The return type is `ReactElement` rather than `ReactNode` because React 17's
 * `@types/react` still requires components to return `ReactElement | null`;
 * `ReactNode` admits `undefined` and fails there with TS2786.
 */
export function CreatorWalletsProvider({
  client,
  children,
}: CreatorWalletsProviderProps): ReactElement {
  return <CreatorWalletsContext.Provider value={client}>{children}</CreatorWalletsContext.Provider>;
}

export function useCreatorWalletsClient(): CreatorWalletsClient {
  const client = useContext(CreatorWalletsContext);
  if (!client) {
    throw new Error(
      'No Creator Wallets client found. Wrap this tree in <CreatorWalletsProvider client={createCreatorWalletsClient(...)}>.',
    );
  }
  return client;
}
