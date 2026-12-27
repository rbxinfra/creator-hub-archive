import type { ReactElement } from 'react';
import React, { useCallback, useState } from 'react';
import type { IPContent } from '@rbx/client-rights/v1';
import { Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Button, Grid, Typography } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { IP_FAMILIES_HREF } from '../../../ipFamilies/urls';
import AddTrademarkSideSheet from '../createRemovalRequest/AddTrademarkSideSheet';
import ReportTypeSection, { ReportType } from '../createRemovalRequest/ReportTypeSection';
import TrademarkListItem from '../createRemovalRequest/TrademarkListItem';

const TRADEMARK_EMAIL = 'trademark_agent@roblox.com';

export type OriginalContentSectionProps = {
  reportType: ReportType;
  /** Renders the report type selector when provided. Undefined when `enableTrademark` is off. */
  setReportType?: (reportType: ReportType) => void;
  /** Locks the report type, e.g. once creations have been added to the request. */
  isReportTypeLocked?: boolean;
  selectedTrademark?: IPContent;
  onSelectTrademark: (trademark: IPContent) => void;
  onRemoveTrademark: () => void;
  largeColumnSize?: number;
  /** Column size of the selected trademark. Defaults to `largeColumnSize`. */
  selectedTrademarkColumnSize?: number;
  /** The flow's copyright original content fields, shown for copyright reports. */
  children: ReactElement;
};

/**
 * OriginalContentSection is the shared "Report type" + "Your creation" section used by every
 * claim and removal request creation flow. For copyright reports it renders the flow's own
 * original content fields; for trademark reports it lets the user pick a registered trademark
 * from their IP Library. Must be rendered inside a Grid container.
 */
const OriginalContentSection = ({
  reportType,
  setReportType,
  isReportTypeLocked = false,
  selectedTrademark,
  onSelectTrademark,
  onRemoveTrademark,
  largeColumnSize = 12,
  selectedTrademarkColumnSize = largeColumnSize,
  children,
}: OriginalContentSectionProps) => {
  const { translate, translateHTML } = useTranslation();
  const [isSideSheetOpen, setIsSideSheetOpen] = useState(false);
  const isTrademarkReport = reportType === ReportType.TrademarkInfringement;

  const handleOpenSideSheet = useCallback(() => {
    setIsSideSheetOpen(true);
  }, []);

  const handleCloseSideSheet = useCallback(() => {
    setIsSideSheetOpen(false);
  }, []);

  return (
    <>
      {setReportType !== undefined && (
        <Grid item XSmall={12} Large={12}>
          <ReportTypeSection
            reportType={reportType}
            setReportType={setReportType}
            isDisabled={isReportTypeLocked}
          />
        </Grid>
      )}
      <Grid item XSmall={12} Large={12}>
        <Typography variant='h5'>
          {isTrademarkReport
            ? translate('Heading.YourTrademark')
            : translate('Heading.YourCreation')}
        </Typography>
      </Grid>
      {isTrademarkReport ? (
        <>
          <Grid item XSmall={12} Large={largeColumnSize}>
            <Typography variant='body1' color='secondary'>
              {translateHTML('Description.YourTrademark', [
                {
                  opening: 'ipLibraryStart',
                  closing: 'ipLibraryEnd',
                  content: (chunks) => (
                    <Link href={IP_FAMILIES_HREF} variant='Inline' underline='always'>
                      {chunks}
                    </Link>
                  ),
                },
                {
                  opening: 'emailStart',
                  closing: 'emailEnd',
                  content: (chunks) => (
                    <Link href={`mailto:${TRADEMARK_EMAIL}`} variant='Inline' underline='always'>
                      {chunks}
                    </Link>
                  ),
                },
              ])}
            </Typography>
          </Grid>
          {selectedTrademark && (
            <Grid item XSmall={12} Large={selectedTrademarkColumnSize}>
              <TrademarkListItem
                trademark={selectedTrademark}
                variant='selected'
                onRemove={onRemoveTrademark}
              />
            </Grid>
          )}
          <Grid item XSmall={12}>
            <Button
              variant='contained'
              color='secondary'
              size='medium'
              onClick={handleOpenSideSheet}>
              {translate('Action.Select')}
            </Button>
          </Grid>
          {isSideSheetOpen && (
            <AddTrademarkSideSheet
              onClose={handleCloseSideSheet}
              onConfirm={onSelectTrademark}
              selectedTrademark={selectedTrademark}
            />
          )}
        </>
      ) : (
        children
      )}
    </>
  );
};

export default withTranslation(OriginalContentSection, [TranslationNamespace.RightsPortal]);
