import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameEventDetails } from '@modules/clients/virtualEvents';
import GameEventContext from '../GameEventContext';
import { eventManager } from '../utils/EventManager';

interface GameEventState {
  eventId: string | null;
  eventDetails: GameEventDetails | null;
}

export interface GameEventProviderProps {
  eventId: string;
}

const GameEventProvider: FunctionComponent<React.PropsWithChildren<GameEventProviderProps>> = ({
  children,
  eventId,
}) => {
  const [eventState, setEventState] = useState<GameEventState>({
    eventId: null,
    eventDetails: null,
  });

  const fetchEvent = useCallback(
    (id: string, isDataRefreshed = false) => eventManager.getGameEventDetails(id, isDataRefreshed),
    [],
  );

  const refreshEventDetails = useCallback(async () => {
    if (eventId) {
      const fetchedEventDetails = await fetchEvent(eventId, true);
      setEventState({ eventId, eventDetails: fetchedEventDetails });
      return;
    }
    throw new Error('Cannot refresh game event details without an event ID');
  }, [eventId, fetchEvent]);

  useEffect(() => {
    if (!eventId) {
      return undefined;
    }

    let cancelled = false;
    void fetchEvent(eventId).then((fetchedEventDetails) => {
      if (!cancelled) {
        setEventState({ eventId, eventDetails: fetchedEventDetails });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [eventId, fetchEvent]);

  const isLoading = eventId !== eventState.eventId;
  const eventDetails = eventState.eventId === eventId ? eventState.eventDetails : null;

  const eventProviderValue = useMemo(
    () => ({ isLoading, eventDetails, refreshEventDetails }),
    [isLoading, eventDetails, refreshEventDetails],
  );

  return (
    <GameEventContext.Provider value={eventProviderValue}>{children}</GameEventContext.Provider>
  );
};

export default GameEventProvider;
