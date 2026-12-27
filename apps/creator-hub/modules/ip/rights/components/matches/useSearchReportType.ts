import { ClaimClaimTypeEnum } from '@rbx/client-rights/v1';
import useReportType from '../../hooks/useReportType';
import { ReportType } from '../createRemovalRequest/ReportTypeSection';

/**
 * useSearchReportType wraps useReportType for the Matches page claim flows.
 *
 * Matches claim items keep the match's discovery source, which the rights backend doesn't accept for
 * trademark claims yet, so every Matches search stays copyright-only until it does. Experience searches
 * stay copyright-only regardless: their original content is the preset experience.
 */
export default function useSearchReportType(isExperienceSearch: boolean) {
  const { isFetched, reportType, setReportType, claimType } = useReportType({
    isTrademarkSupported: false,
  });

  if (isExperienceSearch) {
    return {
      isFetched,
      reportType: ReportType.CopyrightInfringement,
      setReportType: undefined,
      claimType: ClaimClaimTypeEnum.Copyright,
    };
  }

  return { isFetched, reportType, setReportType, claimType };
}
