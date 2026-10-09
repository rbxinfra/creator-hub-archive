/**
 * Which side of a client session the details page describes: the player's client, or the game
 * server the session ran on. Each side has its own timeline span and its own cards.
 */
export const ClientSessionDetailsSide = {
  Client: 'client',
  Server: 'server',
} as const;

export type ClientSessionDetailsSide =
  (typeof ClientSessionDetailsSide)[keyof typeof ClientSessionDetailsSide];

export const isClientSessionDetailsSide = (value: string): value is ClientSessionDetailsSide =>
  Object.values<string>(ClientSessionDetailsSide).includes(value);
