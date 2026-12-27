import { useCallback, useState } from 'react';
import { Button, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { PageLoading } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../utils/logger';
import IphManualMatchRequestDialog from './components/IphManualMatchRequestDialog';
import LicenseRequestsTable from './components/LicenseRequestsTable';
import { useManualMatchesQuery } from './hooks/useManualMatchesQuery';

const LicenseRequestsContainer = () => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logEvent } = useLicenseManagerLogger();
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);

  const manualScanCandidatesQuery = useManualMatchesQuery({ pageSize: 1 });
  const numRequestsSubmittedToday = manualScanCandidatesQuery.manualCandidatesSubmittedToday ?? 0;
  const maxDailyLimit = manualScanCandidatesQuery.maxDailyLimit ?? 0;
  const shouldDisableManualScan =
    !manualScanCandidatesQuery.isPending && numRequestsSubmittedToday >= maxDailyLimit;

  const handleOpenRequestDialog = useCallback(() => {
    logEvent(LicenseManagerClickEvent.MatchesTableOpenManualScanRequestModalClickEvent);
    setIsRequestDialogOpen(true);
  }, [logEvent]);

  const handleCloseRequestDialog = useCallback(() => {
    logEvent(LicenseManagerClickEvent.MatchesTableCloseManualScanRequestModalClickEvent);
    setIsRequestDialogOpen(false);
  }, [logEvent]);

  if (manualScanCandidatesQuery.isPending) {
    return <PageLoading />;
  }

  const requestButton = (
    <Button
      isDisabled={shouldDisableManualScan}
      onClick={handleOpenRequestDialog}
      size='Medium'
      variant='Standard'>
      {translate('Action.RequestMatch')}
    </Button>
  );

  return (
    <>
      <div className='flex flex-col gap-medium margin-bottom-small medium:flex-row medium:items-center medium:justify-between'>
        <p className='content-muted text-body-large margin-none'>
          {tPendingTranslation(
            'Request a licensing review for a specific game. Track your requests and results in the table below.',
            'Description of the License requests page and where rights holders can track their requests.',
            translationKey('Description.LicenseRequests', TranslationNamespace.AgreementsManager),
          )}
        </p>
        <div className='shrink-0'>
          {shouldDisableManualScan ? (
            <Tooltip
              position='left-center'
              title={translate('Label.DailyLimitReached', {
                maxLimit: String(maxDailyLimit),
              })}>
              <TooltipTrigger asChild>
                <span>{requestButton}</span>
              </TooltipTrigger>
            </Tooltip>
          ) : (
            requestButton
          )}
        </div>
      </div>
      <LicenseRequestsTable
        openDialog={shouldDisableManualScan ? undefined : handleOpenRequestDialog}
      />
      {isRequestDialogOpen ? (
        <IphManualMatchRequestDialog
          isOpen
          maxDailyLimit={maxDailyLimit}
          numRequestsSubmittedToday={numRequestsSubmittedToday}
          onClose={handleCloseRequestDialog}
          onConfirm={handleCloseRequestDialog}
        />
      ) : null}
    </>
  );
};

export default withTranslation(LicenseRequestsContainer, [
  TranslationNamespace.Navigation,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.Licenses,
  TranslationNamespace.Creations,
  TranslationNamespace.Controls,
]);
