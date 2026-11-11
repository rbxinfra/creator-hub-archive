import { useContext } from 'react';
import gameEventContext from '../GameEventContext';

export default function useCurrentGameEvent() {
  return useContext(gameEventContext);
}
