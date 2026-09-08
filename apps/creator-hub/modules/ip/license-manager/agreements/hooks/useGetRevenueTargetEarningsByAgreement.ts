import { useQuery } from '@tanstack/react-query';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { GET_REVENUE_TARGET_EARNINGS_BY_AGREEMENT_QUERY_KEY } from '../../queryKeys';

const EARNINGS_START_DATE = '2026-01-01';

const toDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const useGetRevenueTargetEarningsByAgreement = (agreementId?: string) => {
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;
  const endDate = toDateString(new Date());

  return useQuery({
    queryKey: GET_REVENUE_TARGET_EARNINGS_BY_AGREEMENT_QUERY_KEY(
      accountId,
      agreementId,
      EARNINGS_START_DATE,
      endDate,
    ),
    queryFn: async () => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }
      if (!agreementId) {
        throw new Error('Missing agreement ID');
      }

      return contentLicensingClient.listRevenueTargetEarningsByAgreement(
        accountId,
        agreementId,
        EARNINGS_START_DATE,
        endDate,
      );
    },
    enabled: !!accountId && !!agreementId,
  });
};

export default useGetRevenueTargetEarningsByAgreement;
