import { ThumbnailTargetType } from '@rbx/client-transaction-history-api/v1';
import type { TransactionSource, TransactionThumbnailTarget } from '../types';

/** Any transaction row that can show a source avatar and, optionally, a product thumbnail. */
export interface ThumbnailedTransaction {
  source: TransactionSource;
  thumbnail?: TransactionThumbnailTarget;
}

const ThumbnailTargetTypeOrder = [
  ThumbnailTargetType.Asset,
  ThumbnailTargetType.Bundle,
  ThumbnailTargetType.GamePass,
  ThumbnailTargetType.Universe,
  ThumbnailTargetType.User,
  ThumbnailTargetType.Group,
] as const;

const SourceThumbnailTargetTypes: readonly ThumbnailTargetType[] = [
  ThumbnailTargetType.User,
  ThumbnailTargetType.Group,
];

export const parseThumbnailTargetId = (value: string | undefined): number | undefined => {
  if (value === undefined || !/^\d+$/.test(value)) {
    return undefined;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};

/** The transaction `thumbnail` describes the product; User/Group targets there are ignored. */
export const isProductThumbnailTarget = (target: TransactionThumbnailTarget | undefined): boolean =>
  target !== undefined && !SourceThumbnailTargetTypes.includes(target.type);

export const getSourceThumbnailTarget = ({
  kind,
  id,
}: TransactionSource): TransactionThumbnailTarget | undefined => {
  const targetId = parseThumbnailTargetId(id);
  if (targetId === undefined) {
    return undefined;
  }
  if (kind === 'user') {
    return { type: ThumbnailTargetType.User, id: targetId };
  }
  if (kind === 'group') {
    return { type: ThumbnailTargetType.Group, id: targetId };
  }
  if (kind === 'experience') {
    return { type: ThumbnailTargetType.Universe, id: targetId };
  }
  return undefined;
};

export const groupTransactionThumbnailTargets = (
  transactions: readonly ThumbnailedTransaction[],
): ReadonlyMap<ThumbnailTargetType, readonly number[]> => {
  const targetsByType = new Map<ThumbnailTargetType, Set<number>>();
  const addTarget = (target: TransactionThumbnailTarget | undefined) => {
    if (target?.id === undefined) {
      return;
    }
    const targets = targetsByType.get(target.type) ?? new Set<number>();
    targets.add(target.id);
    targetsByType.set(target.type, targets);
  };
  transactions.forEach(({ thumbnail, source }) => {
    if (isProductThumbnailTarget(thumbnail)) {
      addTarget(thumbnail);
    }
    addTarget(getSourceThumbnailTarget(source));
  });

  return new Map(
    ThumbnailTargetTypeOrder.flatMap((type) => {
      const targets = targetsByType.get(type);
      return targets === undefined
        ? []
        : [[type, Array.from(targets).sort((left, right) => left - right)] as const];
    }),
  );
};

export const getTransactionThumbnailKey = ({
  type,
  id,
}: TransactionThumbnailTarget): string | undefined =>
  id === undefined ? undefined : `${type}:${id}`;

export const getTransactionThumbnailUrl = (
  urls: ReadonlyMap<string, string>,
  target: TransactionThumbnailTarget | undefined,
): string | undefined => {
  if (target === undefined) {
    return undefined;
  }
  const key = getTransactionThumbnailKey(target);
  return key === undefined ? undefined : urls.get(key);
};
