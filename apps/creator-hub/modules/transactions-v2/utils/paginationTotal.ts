export interface PaginationTotalParams {
  rangeEnd: number;
  pageSize: number;
  hasNextPage: boolean;
  totalCount?: number;
}

export const getPaginationTotal = ({
  rangeEnd,
  pageSize,
  hasNextPage,
  totalCount,
}: PaginationTotalParams): number =>
  totalCount === undefined
    ? rangeEnd + (hasNextPage ? pageSize : 0)
    : Math.max(totalCount, rangeEnd);
