/**
 * Which side of a client session the details page describes: the player's client, or the game
 * server the session ran on. Each side has its own timeline span and its own cards.
 */
export const SessionDetailsSide = {
  Client: 'client',
  Server: 'server',
} as const;

export type SessionDetailsSide = (typeof SessionDetailsSide)[keyof typeof SessionDetailsSide];

export const isSessionDetailsSide = (value: string): value is SessionDetailsSide =>
  Object.values<string>(SessionDetailsSide).includes(value);
