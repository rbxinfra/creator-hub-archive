import { useState } from 'react';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import { ReportType } from '../components/createRemovalRequest/ReportTypeSection';
import { getClaimTypeFromReportType } from '../helpers/getTrademarkContent';

/**
 * useReportType owns the copyright vs. trademark report type state shared by every
 * claim and removal request creation flow.
 *
 * When `enableTrademark` is off, the report type is always copyright and `setReportType`
 * is undefined so that the report type selector is not rendered.
 */
export default function useReportType() {
  const {
    isFetched,
    params: { enableTrademark },
  } = useIXPParameters(IXPLayers.RightsManager, { restoreInitialValueFromCache: true });
  const [selectedReportType, setSelectedReportType] = useState<ReportType>(
    ReportType.CopyrightInfringement,
  );

  const isTrademarkEnabled = enableTrademark === true;
  const reportType = isTrademarkEnabled ? selectedReportType : ReportType.CopyrightInfringement;

  return {
    isFetched,
    isTrademarkEnabled,
    reportType,
    setReportType: isTrademarkEnabled ? setSelectedReportType : undefined,
    claimType: getClaimTypeFromReportType(reportType),
  };
}
