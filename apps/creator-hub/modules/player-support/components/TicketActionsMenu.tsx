import React, { useCallback, useState } from 'react';
import { useFlag } from '@rbx/flags';
import {
  Button,
  clsx,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ProgressCircle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  enablePlayerSupportArchive,
  enablePlayerSupportSpamManagement,
} from '@generated/flags/creatorGameops';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { CreatorSpamOverrideAction } from '@modules/clients/creatorCommunication';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import useSnackbarAlert from '@modules/miscellaneous/hooks/useSnackbarAlert';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useArchiveTicketMutation from '../hooks/useArchiveTicketMutation';
import useDeleteTicketMutation from '../hooks/useDeleteTicketMutation';
import useReportTicketMutation from '../hooks/useReportTicketMutation';
import useSpamOverrideMutation from '../hooks/useSpamOverrideMutation';
import { PlayerSupportSpamChange } from '../utils/spamTicketCache';
import PlayerSupportArchiveConfirmDialog from './PlayerSupportArchiveConfirmDialog';

const SNACKBAR_ANCHOR = { vertical: 'bottom', horizontal: 'center' } as const;

export interface TicketActionsMenuProps {
  universeId: number;
  ticketId: string;
  /**
   * When false, the kebab is hidden until the parent `group` is hovered or
   * focused; when true (e.g. mobile cards, ticket detail page), it always
   * renders. The trigger is also forced visible while the popover is open so
   * the menu stays anchored after the cursor leaves the row.
   */
  alwaysVisible?: boolean;
  /** Surface this menu is rendered on, used to disambiguate analytics events. */
  surface?: 'list' | 'detail';
  onReported?: () => void;
  onArchived?: () => void;
  /** Whether the ticket is marked as potential spam, which swaps archive for the spam actions. */
  isPotentialSpam?: boolean;
  onSpamChange?: (change: PlayerSupportSpamChange) => void;
  canManage?: boolean;
  onTranslationToggle?: (ticketId: string) => void;
  hasTranslation?: boolean;
  isTranslationDisabled?: boolean;
}

/** Stops click/keydown propagation so menu actions do not open the ticket. */
const TicketActionsMenu: React.FunctionComponent<TicketActionsMenuProps> = ({
  universeId,
  ticketId,
  alwaysVisible = false,
  surface,
  onReported,
  onArchived,
  isPotentialSpam = false,
  onSpamChange,
  canManage = true,
  onTranslationToggle,
  hasTranslation = false,
  isTranslationDisabled = false,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { value: isArchiveEnabled } = useFlag(enablePlayerSupportArchive);
  const { value: isSpamManagementEnabled } = useFlag(enablePlayerSupportSpamManagement);
  const isSpamTicket = isSpamManagementEnabled === true && isPotentialSpam;
  const showSnackbarMessage = useSnackbarAlert();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isArchiveConfirmOpen, setIsArchiveConfirmOpen] = useState(false);

  const {
    mutate: updateSpamOverride,
    isPending: isUpdatingSpam,
    variables: pendingSpamAction,
  } = useSpamOverrideMutation({
    universeId,
    ticketId,
    onSuccess: (_response, action) =>
      onSpamChange?.(
        action === CreatorSpamOverrideAction.MarkAsSpam
          ? PlayerSupportSpamChange.MarkedAsSpam
          : PlayerSupportSpamChange.MarkedAsNotSpam,
      ),
    onError: () => {
      showSnackbarMessage(
        'error',
        translate('Message.PlayerSupport.BulkActionFailure'),
        'standard',
        SNACKBAR_ANCHOR,
      );
    },
  });

  const { mutate: deleteTicket, isPending: isDeleting } = useDeleteTicketMutation({
    universeId,
    ticketId,
    onSuccess: () => onSpamChange?.(PlayerSupportSpamChange.Deleted),
    onError: () => {
      showSnackbarMessage(
        'error',
        translate('Message.PlayerSupport.BulkActionFailure'),
        'standard',
        SNACKBAR_ANCHOR,
      );
    },
  });

  const { mutate: archiveTicket, isPending: isArchiving } = useArchiveTicketMutation({
    universeId,
    ticketId,
    onSuccess: () => onArchived?.(),
    onError: () => {
      showSnackbarMessage(
        'error',
        translate('Message.PlayerSupport.ArchiveFailure'),
        'standard',
        SNACKBAR_ANCHOR,
      );
    },
  });

  const { mutate: reportTicket, isPending: isReporting } = useReportTicketMutation({
    universeId,
    ticketId,
    onSuccess: () => {
      setIsConfirmOpen(false);
      showSnackbarMessage(
        'success',
        translate('Message.PlayerSupport.ReportSupportRequestSuccess'),
      );
      onReported?.();
    },
    onError: () => {
      setIsConfirmOpen(false);
      showSnackbarMessage('error', translate('Message.PlayerSupport.ReportSupportRequestError'));
    },
  });

  const handleReportSelected = useCallback(() => {
    unifiedLoggerClient.logClickEvent({
      eventName: 'playerSupport.selectReport',
      parameters: {
        universeId: String(universeId),
        ticketId,
        surface: surface ?? '',
      },
    });
    // Close the popover first so it doesn't fight with the dialog's focus trap.
    setIsMenuOpen(false);
    setIsConfirmOpen(true);
  }, [universeId, ticketId, surface]);

  const handleConfirmReport = useCallback(() => {
    unifiedLoggerClient.logClickEvent({
      eventName: 'playerSupport.confirmReport',
      parameters: {
        universeId: String(universeId),
        ticketId,
        surface: surface ?? '',
      },
    });
    reportTicket();
  }, [reportTicket, universeId, ticketId, surface]);

  const handleCancelReport = useCallback(() => {
    setIsConfirmOpen(false);
  }, []);

  const handleArchiveSelected = useCallback(() => {
    unifiedLoggerClient.logClickEvent({
      eventName: 'playerSupport.selectArchive',
      parameters: {
        universeId: String(universeId),
        ticketId,
        surface: surface ?? '',
      },
    });
    setIsMenuOpen(false);
    setIsArchiveConfirmOpen(true);
  }, [universeId, ticketId, surface]);

  const handleConfirmArchive = useCallback(() => {
    setIsArchiveConfirmOpen(false);
    archiveTicket();
  }, [archiveTicket]);

  const handleSpamOverrideSelected = useCallback(
    (action: CreatorSpamOverrideAction) => {
      unifiedLoggerClient.logClickEvent({
        eventName:
          action === CreatorSpamOverrideAction.MarkAsSpam
            ? 'playerSupport.selectMarkAsSpam'
            : 'playerSupport.selectMarkAsNotSpam',
        parameters: {
          universeId: String(universeId),
          ticketId,
          surface: surface ?? '',
        },
      });
      setIsMenuOpen(false);
      updateSpamOverride(action);
    },
    [updateSpamOverride, universeId, ticketId, surface],
  );

  const handleMarkAsSpamSelected = useCallback(
    () => handleSpamOverrideSelected(CreatorSpamOverrideAction.MarkAsSpam),
    [handleSpamOverrideSelected],
  );

  const handleMarkAsNotSpamSelected = useCallback(
    () => handleSpamOverrideSelected(CreatorSpamOverrideAction.MarkAsNotSpam),
    [handleSpamOverrideSelected],
  );

  const handleDeleteSelected = useCallback(() => {
    unifiedLoggerClient.logClickEvent({
      eventName: 'playerSupport.selectDelete',
      parameters: {
        universeId: String(universeId),
        ticketId,
        surface: surface ?? '',
      },
    });
    setIsMenuOpen(false);
    deleteTicket();
  }, [deleteTicket, universeId, ticketId, surface]);

  const stopPropagation = useCallback((e: React.SyntheticEvent) => {
    e.stopPropagation();
  }, []);

  const handleTranslationSelected = useCallback(() => {
    setIsMenuOpen(false);
    onTranslationToggle?.(ticketId);
  }, [onTranslationToggle, ticketId]);
  const translationLabel = hasTranslation
    ? tPendingTranslation(
        'View original',
        'Restore original ticket messages when their source language is unknown or mixed',
        translationKey('Action.ViewOriginal', TranslationNamespace.PlayerFeedback),
      )
    : tPendingTranslation(
        'View translation',
        'Button under ticket activity that displays translated player messages',
        translationKey('Action.ViewTranslation', TranslationNamespace.PlayerFeedback),
      );
  const archiveLabel = translate('Action.PlayerSupport.Archive');
  const isActionPending = isReporting || isArchiving || isUpdatingSpam || isDeleting;

  // Menu actions run after the popover closes, so the trigger turns into a spinner
  // labelled with the running action. Report shows its progress in its dialog instead.
  const getPendingActionLabel = (): string | undefined => {
    if (isArchiving) {
      return archiveLabel;
    }
    if (isDeleting) {
      return translate('Action.PlayerSupport.Delete');
    }
    if (isUpdatingSpam) {
      return pendingSpamAction === CreatorSpamOverrideAction.MarkAsSpam
        ? translate('Action.PlayerSupport.MarkAsSpam')
        : translate('Action.PlayerSupport.MarkAsNotSpam');
    }
    return undefined;
  };
  const pendingActionLabel = getPendingActionLabel();

  // Foundation Tailwind exposes `opacity` only via arbitrary values, so use
  // the first-class `invisible`/`visible` utilities instead.
  const visibilityClass = clsx(
    alwaysVisible || isMenuOpen || isConfirmOpen || isArchiveConfirmOpen || pendingActionLabel
      ? 'visible'
      : 'invisible group-hover:visible group-focus-within:visible',
  );

  return (
    <div
      className={visibilityClass}
      onClick={stopPropagation}
      onKeyDown={stopPropagation}
      role='presentation'>
      {pendingActionLabel ? (
        <div className='size-800 items-center justify-center flex'>
          <ProgressCircle variant='Indeterminate' size='Small' ariaLabel={pendingActionLabel} />
        </div>
      ) : (
        <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <PopoverTrigger asChild>
            <IconButton
              as='button'
              icon='icon-filled-three-dots-vertical'
              size='Small'
              variant='Utility'
              isCircular
              isDisabled={isActionPending}
              ariaLabel={translate('Label.AriaLabel.MoreOptions')}
            />
          </PopoverTrigger>
          <PopoverContent
            side='bottom'
            align='end'
            ariaLabel={translate('Label.AriaLabel.MoreOptions')}>
            <Menu size='Medium'>
              <MenuSection>
                {onTranslationToggle && (
                  <MenuItem
                    value='translate'
                    title={translationLabel}
                    leading={<Icon name='icon-regular-language-characters' size='Small' />}
                    disabled={isActionPending || isTranslationDisabled}
                    onSelect={handleTranslationSelected}
                  />
                )}
                {canManage && (
                  <MenuItem
                    value='report'
                    title={translate('Action.Report')}
                    leading={<Icon name='icon-regular-flag' size='Small' />}
                    disabled={isActionPending}
                    onSelect={handleReportSelected}
                  />
                )}
                {canManage && isArchiveEnabled && !isSpamTicket && (
                  <MenuItem
                    value='archive'
                    title={archiveLabel}
                    leading={<Icon name='icon-regular-file-box' size='Small' />}
                    disabled={isActionPending}
                    onSelect={handleArchiveSelected}
                  />
                )}
                {canManage && isSpamManagementEnabled && !isSpamTicket && (
                  <MenuItem
                    value='mark-as-spam'
                    title={translate('Action.PlayerSupport.MarkAsSpam')}
                    leading={<Icon name='icon-regular-triangle-exclamation' size='Small' />}
                    disabled={isActionPending}
                    onSelect={handleMarkAsSpamSelected}
                  />
                )}
                {canManage && isSpamTicket && (
                  <>
                    <MenuItem
                      value='mark-as-not-spam'
                      title={translate('Action.PlayerSupport.MarkAsNotSpam')}
                      leading={<Icon name='icon-regular-triangle-exclamation' size='Small' />}
                      disabled={isActionPending}
                      onSelect={handleMarkAsNotSpamSelected}
                    />
                    <MenuItem
                      value='delete'
                      title={translate('Action.PlayerSupport.Delete')}
                      leading={<Icon name='icon-regular-trash-can' size='Small' />}
                      disabled={isActionPending}
                      onSelect={handleDeleteSelected}
                    />
                  </>
                )}
              </MenuSection>
            </Menu>
          </PopoverContent>
        </Popover>
      )}
      <Dialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        isModal
        size='Medium'
        hasCloseAffordance={false}>
        <DialogContent className='width-full'>
          <DialogBody className='gap-xsmall flex flex-col'>
            <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
              {translate('Description.PlayerSupport.ConfirmReportTicket')}
            </DialogTitle>
            <span className='content-default text-body-medium'>
              {translate('Description.PlayerSupport.ConfirmReportTicketDesc')}
            </span>
          </DialogBody>
          <DialogFooter className='gap-small flex flex-row'>
            <Button
              variant='Standard'
              size='Medium'
              className='grow-1 basis-0'
              isDisabled={isReporting}
              onClick={handleCancelReport}>
              {translate('Action.Cancel')}
            </Button>
            <Button
              variant='Alert'
              size='Medium'
              className='grow-1 basis-0'
              isLoading={isReporting}
              onClick={handleConfirmReport}>
              {translate('Action.Report')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PlayerSupportArchiveConfirmDialog
        open={isArchiveConfirmOpen}
        onOpenChange={setIsArchiveConfirmOpen}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
};

export default TicketActionsMenu;
