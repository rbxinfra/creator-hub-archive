import { useContext } from 'react';
import { OwnershipContext } from './OwnershipContext';

/**
 * Access the nearest ownership context. Renderers need its `payload`.
 */
export default function useOwnership() {
  return useContext(OwnershipContext);
}
