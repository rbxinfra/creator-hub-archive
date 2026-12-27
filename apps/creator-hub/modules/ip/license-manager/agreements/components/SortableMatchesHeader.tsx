import type {
  AgreementCandidateIndexSortBy,
  AgreementCandidateIndexSortDirection,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementCandidateIndexSortDirection as SortDirection } from '@rbx/client-content-licensing-api/v1';
import { TableCell, TableSortLabel } from '@rbx/ui';

interface SortableMatchesHeaderProps {
  label: string;
  sortKey: AgreementCandidateIndexSortBy;
  activeSortBy?: AgreementCandidateIndexSortBy;
  sortDirection?: AgreementCandidateIndexSortDirection;
  onSort?: (sortBy: AgreementCandidateIndexSortBy) => void;
}

const SortableMatchesHeader = ({
  label,
  sortKey,
  activeSortBy,
  sortDirection,
  onSort,
}: SortableMatchesHeaderProps) => {
  if (!onSort) {
    return <TableCell>{label}</TableCell>;
  }

  const isActive = activeSortBy === sortKey;
  const tableSortDirection = isActive && sortDirection === SortDirection.Desc ? 'desc' : 'asc';

  return (
    <TableCell sortDirection={isActive ? tableSortDirection : false}>
      <TableSortLabel
        active={isActive}
        direction={tableSortDirection}
        onClick={() => onSort(sortKey)}>
        {label}
      </TableSortLabel>
    </TableCell>
  );
};

export default SortableMatchesHeader;
