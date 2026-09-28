import type { FC } from 'react';
import AgreementEarningsOverview from '../../agreements/components/AgreementEarningsOverview';

interface CreatorAgreementAnalyticsTabProps {
  agreementId: string;
}

const CreatorAgreementAnalyticsTab: FC<CreatorAgreementAnalyticsTabProps> = ({ agreementId }) => (
  <AgreementEarningsOverview agreementId={agreementId} audience='creator' />
);

export default CreatorAgreementAnalyticsTab;
