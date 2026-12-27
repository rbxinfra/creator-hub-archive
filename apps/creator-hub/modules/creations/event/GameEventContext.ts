import { createContext } from 'react';
import type { GameEventDetails } from '@modules/clients/virtualEvents';

type TGameEventContext = {
  isLoading: boolean;
  eventDetails: GameEventDetails | null;
  refreshEventDetails: () => Promise<void>;
};

const gameEventContext = createContext<TGameEventContext>({
  isLoading: false,
  eventDetails: null,
  refreshEventDetails: () => {
    throw new Error('Cannot refresh game event details prior to fetching for the first time');
  },
});

export default gameEventContext;
