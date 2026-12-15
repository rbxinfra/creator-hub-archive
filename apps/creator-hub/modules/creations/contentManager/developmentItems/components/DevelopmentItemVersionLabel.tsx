import type { FunctionComponent } from 'react';
import { clsx } from '@rbx/foundation-ui';
import {
  canConfigureDevelopmentItem,
  type DevelopmentItemsInventoryItem,
} from '../developmentItemsInventoryUtils';
import DevelopmentItemRejectedWarning from './DevelopmentItemRejectedWarning';
import type { DevelopmentItemRejectedWarningLabels } from './DevelopmentItemRejectedWarning';

export type DevelopmentItemVersionLabels = DevelopmentItemRejectedWarningLabels & {
  draft: string;
  versionNumber: (version: number) => string;
};

type DevelopmentItemVersionLabelProps = {
  className?: string;
  item: Pick<
    DevelopmentItemsInventoryItem,
    'moderationState' | 'revisionId' | 'sources' | 'versionStatus'
  >;
  labels: DevelopmentItemVersionLabels;
};

/** Shows an item's latest version, a muted Draft when it is unpublished, and a rejection warning. */
const DevelopmentItemVersionLabel: FunctionComponent<DevelopmentItemVersionLabelProps> = ({
  className,
  item,
  labels,
}) => {
  const isDraft = item.versionStatus === 'Draft';
  const isRejected = item.moderationState === 'Rejected';
  if (item.revisionId == null && !isDraft && !isRejected) {
    return null;
  }

  return (
    <span className={clsx('inline-flex items-center gap-xsmall text-no-wrap', className)}>
      {item.revisionId != null && <span>{labels.versionNumber(item.revisionId)}</span>}
      {isRejected && (
        <DevelopmentItemRejectedWarning
          canAppeal={canConfigureDevelopmentItem(item)}
          labels={labels}
        />
      )}
      {isDraft && <span className='content-muted'>{labels.draft}</span>}
    </span>
  );
};

export default DevelopmentItemVersionLabel;
