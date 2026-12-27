import { useCallback, useState, type FC } from 'react';
import NextLink from 'next/link';
import {
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { DataCaptureHomeTabs } from '../constants/dataCaptureHomeTabs';
import {
  isDataCapturePublishDenied,
  useDataCapturePublishAccess,
  useDataCapturePublishDeniedMessage,
} from '../hooks/useDataCapturePublishAccess';
import { useDataCaptureClient } from './DataCaptureClientProvider';
import DataCaptureDeleteConfirmDialog from './DataCaptureDeleteConfirmDialog';

type DataCaptureRequestActionsProps = {
  universeId: number;
  requestKey: string;
  collectedCount: number;
};

const DataCaptureRequestActions: FC<DataCaptureRequestActionsProps> = ({
  universeId,
  requestKey,
  collectedCount,
}) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const client = useDataCaptureClient();
  const publishAccess = useDataCapturePublishAccess(universeId);
  const { canPublish } = publishAccess;
  const deniedMessage = useDataCapturePublishDeniedMessage();
  // Edit and delete both publish. The reason only shows once the lookup says no.
  const publishDescription = isDataCapturePublishDenied(publishAccess) ? deniedMessage : undefined;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  const openDeleteDialog = useCallback(() => {
    setIsMenuOpen(false);
    setIsDeleteOpen(true);
  }, []);
  const closeDeleteDialog = useCallback(() => setIsDeleteOpen(false), []);
  const startCollection = useCallback(() => {
    void client.startCollection(universeId, requestKey);
  }, [client, requestKey, universeId]);
  const stopCollection = useCallback(() => {
    void client.stopCollection(universeId, requestKey);
  }, [client, requestKey, universeId]);
  const startLabel = tPendingTranslation(
    'Start data collection',
    'Tooltip for the action that starts collecting data for a data capture request.',
    translationKey(
      'Action.DataCapture.StartCollection',
      TranslationNamespace.AnalyticsObservability,
    ),
  );
  const stopLabel = tPendingTranslation(
    'Stop data collection',
    'Tooltip for the action that stops collecting data for a data capture request.',
    translationKey(
      'Action.DataCapture.StopCollection',
      TranslationNamespace.AnalyticsObservability,
    ),
  );
  const moreLabel = tPendingTranslation(
    'More',
    'Tooltip for the menu of other actions on a data capture request.',
    translationKey('Action.DataCapture.More', TranslationNamespace.AnalyticsObservability),
  );
  const viewCollectedLabel = tPendingTranslation(
    'View collected data',
    'Menu item that opens the data collected for a data capture request.',
    translationKey(
      'Action.DataCapture.ViewCollectedData',
      TranslationNamespace.AnalyticsObservability,
    ),
  );
  const editLabel = translate(translationKey('Action.Edit', TranslationNamespace.Analytics));
  const deleteLabel = translate(translationKey('Action.Delete', TranslationNamespace.Analytics));
  const collectedUrl = `${creatorHub.dashboard.getObservabilityDataCapturesUrl(universeId)}?tab=${DataCaptureHomeTabs.Collected}&key=${encodeURIComponent(requestKey)}`;
  const editUrl = creatorHub.dashboard.getObservabilityDataCaptureEditUrl(universeId, requestKey);

  return (
    <div className='flex items-center gap-xsmall'>
      <Tooltip position='top-center' title={startLabel}>
        <TooltipTrigger asChild>
          <IconButton
            ariaLabel={startLabel}
            icon='icon-filled-play-large'
            size='Small'
            variant='Utility'
            onClick={startCollection}
          />
        </TooltipTrigger>
      </Tooltip>
      <Tooltip position='top-center' title={stopLabel}>
        <TooltipTrigger asChild>
          <IconButton
            ariaLabel={stopLabel}
            icon='icon-filled-stop-large'
            size='Small'
            variant='Utility'
            onClick={stopCollection}
          />
        </TooltipTrigger>
      </Tooltip>
      <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <Tooltip position='top-center' title={moreLabel}>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <IconButton
                ariaLabel={moreLabel}
                icon='icon-filled-three-dots-vertical'
                size='Small'
                variant='Utility'
              />
            </PopoverTrigger>
          </TooltipTrigger>
        </Tooltip>
        <PopoverContent
          ariaLabel={moreLabel}
          side='bottom'
          align='end'
          className='padding-none bg-none stroke-none'>
          <Menu size='Medium'>
            <MenuSection>
              {collectedCount > 0 ? (
                <MenuItem value='view-collected' title={viewCollectedLabel} asChild>
                  <NextLink href={collectedUrl} className='no-underline' onClick={closeMenu} />
                </MenuItem>
              ) : null}
              {canPublish ? (
                <MenuItem value='edit' title={editLabel} asChild>
                  <NextLink href={editUrl} className='no-underline' onClick={closeMenu} />
                </MenuItem>
              ) : (
                <MenuItem
                  value='edit'
                  title={editLabel}
                  description={publishDescription}
                  disabled
                />
              )}
              <MenuItem
                value='delete'
                title={deleteLabel}
                description={publishDescription}
                disabled={!canPublish}
                className='content-action-alert'
                onSelect={openDeleteDialog}
              />
            </MenuSection>
          </Menu>
        </PopoverContent>
      </Popover>
      <DataCaptureDeleteConfirmDialog
        universeId={universeId}
        requestKey={isDeleteOpen ? requestKey : null}
        onDismiss={closeDeleteDialog}
      />
    </div>
  );
};

export default DataCaptureRequestActions;
