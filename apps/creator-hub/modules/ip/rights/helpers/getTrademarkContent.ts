import type { IPContent } from '@rbx/client-rights/v1';
import { ClaimClaimTypeEnum, ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';
import { ReportType } from '../components/createRemovalRequest/ReportTypeSection';
import type { TrademarkContentInfo } from '../types/types';

/**
 * Builds the original content for a claim item that reports trademark infringement.
 * The trademark is referenced by its IP content id, so there is no original link.
 */
export const getTrademarkContent = (trademark: IPContent): TrademarkContentInfo => ({
  myTrademarkContent: trademark,
  contentType: ClaimContentContentTypeEnum.IpContent,
  originalLink: '',
});

/** Maps the report type selected in the form to the claim type sent to the API. */
export const getClaimTypeFromReportType = (reportType: ReportType): ClaimClaimTypeEnum =>
  reportType === ReportType.TrademarkInfringement
    ? ClaimClaimTypeEnum.Trademark
    : ClaimClaimTypeEnum.Copyright;
