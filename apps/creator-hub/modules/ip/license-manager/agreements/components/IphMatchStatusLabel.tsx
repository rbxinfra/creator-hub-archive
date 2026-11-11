import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import { AgreementStatus } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { AccessTimeIcon, InfoOutlinedIcon, Skeleton, TableCell, Typography } from '@rbx/ui';
import StatusLabel from '../../../components/StatusLabel';
import type {
  AgreementStatusBatchItemError,
  AgreementStatusesById,
} from '../hooks/useAgreementStatusesByIdsQuery';
import { getMatchStatusPresentation } from '../utils/matchStatusPresentation';

export interface AgreementStatusesColumnProps {
  statusByAgreementId: AgreementStatusesById | undefined;
  errorsByAgreementId?: Record<string, AgreementStatusBatchItemError> | undefined;
  isPending: boolean;
  isError: boolean;
}

export interface MatchStatusLabelProps {
  status: AgreementStatus | undefined;
  isError?: boolean;
  /** Render the chip with fully rounded (pill) ends instead of the default boxy corners. */
  pill?: boolean;
}

/** Chip-style status used in the matches table and match details drawer (single source of truth). */
const MatchStatusLabel: React.FC<MatchStatusLabelProps> = ({ status, isError, pill }) => {
  const { translate } = useTranslation();
  const presentation = getMatchStatusPresentation(status, isError);
  const icon: ReactElement =
    presentation.icon === 'time' ? (
      <AccessTimeIcon fontSize='inherit' />
    ) : (
      <InfoOutlinedIcon fontSize='inherit' />
    );

  return (
    <StatusLabel
      icon={icon}
      text={translate(presentation.translationKey)}
      variant={presentation.tone === 'default' ? undefined : presentation.tone}
      pill={pill}
    />
  );
};

export interface AgreementStatusFromBatchMapsProps {
  agreementId: string | null | undefined;
  column: AgreementStatusesColumnProps;
  /** Render the chip with fully rounded (pill) ends instead of the default boxy corners. */
  pill?: boolean;
}

/**
 * Renders one agreement’s status by reading that id from the per-agreement maps returned by the
 * batch get-agreement-statuses query (same logic as {@link IphMatchStatusLabel}, without the table cell).
 */
export const AgreementStatusFromBatchMaps: React.FC<AgreementStatusFromBatchMapsProps> = ({
  agreementId,
  column,
  pill,
}) => {
  const { translate } = useTranslation();

  if (!agreementId) {
    return <MatchStatusLabel status={undefined} pill={pill} />;
  }

  if (column.isError) {
    return (
      <Typography color='error' variant='body2'>
        {translate('Error.LoadingData')}
      </Typography>
    );
  }

  const rowError = column.errorsByAgreementId?.[agreementId];
  if (rowError) {
    return <MatchStatusLabel status={undefined} isError pill={pill} />;
  }

  const status = column.statusByAgreementId?.[agreementId];
  if (status === undefined) {
    if (column.isPending) {
      return <Skeleton variant='text' animate width='50%' />;
    }
    return <MatchStatusLabel status={AgreementStatus.None} pill={pill} />;
  }

  return <MatchStatusLabel status={status} pill={pill} />;
};

interface IphMatchStatusLabelProps {
  agreementId: string | null | undefined;
  column: AgreementStatusesColumnProps;
  cellClassName?: string;
  cellLink?: ReactNode;
}

/**
 * Table cell for IPH matches: batch agreement status, loading, error, or “no offer sent”.
 */
const IphMatchStatusLabel: React.FC<IphMatchStatusLabelProps> = ({
  agreementId,
  column,
  cellClassName,
  cellLink,
}) => (
  <TableCell className={cellClassName}>
    {cellLink}
    <AgreementStatusFromBatchMaps agreementId={agreementId} column={column} />
  </TableCell>
);

export default IphMatchStatusLabel;
