import type { FunctionComponent } from 'react';
import { Fragment } from 'react';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Divider } from '@rbx/ui';
import { ownershipTransferEligibilityContent } from '../../constants/contentConstants';
import OwnershipTransferEligibilityItem from '../OwnershipTransferEligibilityItem';
import type { TExperienceEligibilityCheck } from './useExperienceTransferEligibility';

export type TransferEligibilityContentProps = {
  checks: TExperienceEligibilityCheck[];
  isLoading: boolean;
  creatorType: string | undefined;
  creatorId: number | undefined;
};

const TransferEligibilityContent: FunctionComponent<TransferEligibilityContentProps> = ({
  checks,
  isLoading,
  creatorType,
  creatorId,
}) => {
  const { translate } = useTranslation();

  if (isLoading) {
    return <CircularProgress />;
  }

  const universeEligibilityContent = ownershipTransferEligibilityContent.Universe;

  return (
    <div>
      {checks.map(({ key, isPassing }, i) => {
        const { title, description, actionText, actionLink } = universeEligibilityContent[key];
        return (
          <Fragment key={key}>
            <OwnershipTransferEligibilityItem
              title={translate(title)}
              description={translate(description)}
              actionText={actionText !== undefined ? translate(actionText) : undefined}
              actionLink={actionLink?.({ creatorType, creatorId })}
              isPassing={isPassing}
            />
            {i !== checks.length - 1 && <Divider />}
          </Fragment>
        );
      })}
    </div>
  );
};

export default TransferEligibilityContent;
