import type { KeyboardEvent } from 'react';

export const isInteractKey = (e: KeyboardEvent): boolean => {
  const { key } = e;
  return key === 'Enter' || key === ' ' || key === 'Spacebar';
};
