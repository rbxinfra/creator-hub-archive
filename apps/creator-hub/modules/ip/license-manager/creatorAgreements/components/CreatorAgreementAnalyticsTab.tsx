import type { FC } from 'react';
import AgreementEarningsOverview, {
  type AgreementEarningsMode,
} from '../../agreements/components/AgreementEarningsOverview';

interface CreatorAgreementAnalyticsTabProps {
  agreementId: string;
  mode?: AgreementEarningsMode;
  universeId?: number;
}

const CreatorAgreementAnalyticsTab: FC<CreatorAgreementAnalyticsTabProps> = ({
  agreementId,
  mode,
  universeId,
}) => (
  <AgreementEarningsOverview
    agreementId={agreementId}
    audience='creator'
    mode={mode}
    universeId={universeId}
  />
);

export default CreatorAgreementAnalyticsTab;
