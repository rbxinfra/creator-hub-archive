import type { FC } from 'react';
import useTransactionSourceLabel from '../../hooks/useTransactionSourceLabel';
import type { TransactionSource } from '../../types';
import { getSourceUrl } from '../../utils/transactionLinks';
import RowLink from './RowLink';

const SourceNameClass = 'text-title-medium content-default text-truncate-end';

const SourceName: FC<{ source: TransactionSource }> = ({ source }) => {
  const sourceLabel = useTransactionSourceLabel();
  const sourceUrl = getSourceUrl(source);
  if (sourceUrl === undefined) {
    return <span className={SourceNameClass}>{sourceLabel(source)}</span>;
  }
  return (
    <RowLink href={sourceUrl} className={SourceNameClass}>
      {sourceLabel(source)}
    </RowLink>
  );
};

export default SourceName;
