const oneTimePayoutStatuses = ['NotHeld', 'Held', 'Denied'] as const;
export type OneTimePayoutStatus = (typeof oneTimePayoutStatuses)[number];

const isOneTimePayoutStatus = (value: string): value is OneTimePayoutStatus => {
  const statuses: readonly string[] = oneTimePayoutStatuses;
  return statuses.includes(value);
};

const oneTimePayoutStatusByEnumValue: Record<number, OneTimePayoutStatus> = {
  0: 'NotHeld',
  1: 'Held',
  2: 'Denied',
};

export const getOneTimePayoutStatus = (response: unknown): OneTimePayoutStatus | undefined => {
  if (!response || typeof response !== 'object') {
    return undefined;
  }

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the response is untyped; both fields are read as unknown and checked below
  const responseRecord = response as Record<string, unknown>;
  const status = responseRecord.status ?? responseRecord.Status;

  if (typeof status === 'string' && isOneTimePayoutStatus(status)) {
    return status;
  }

  if (typeof status === 'number') {
    return oneTimePayoutStatusByEnumValue[status];
  }

  return undefined;
};
