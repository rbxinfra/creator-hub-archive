import { useCallback, useMemo, useState, type FunctionComponent } from 'react';
import { useFlag } from '@rbx/flags';
import {
  Button,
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
import {
  enablePlayerSupportArchive,
  enablePlayerSupportSpamManagement,
} from '@generated/flags/creatorGameops';
import {
  BulkManageCreatorTicketResultStatus,
  BulkManageCreatorTicketsAction,
  TicketCategory,
  TicketStatus,
  type BulkManageCreatorTicketsResponse,
  type CreatorTicketSummary,
  type TicketResponse,
} from '@modules/clients/creatorCommunication';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import useSnackbarAlert from '@modules/miscellaneous/hooks/useSnackbarAlert';
import { useTableSelectionContext } from '@modules/monetization-shared/table-selection/context';
import {
  useSelectionActions,
  useSelectionStore,
} from '@modules/monetization-shared/table-selection/hooks';
import {
  hasTicketCategoryTranslationKey,
  TICKET_CATEGORY_TRANSLATION_KEY,
} from '../constants/ticketLabels';
import useBulkManageTicketsMutation from '../hooks/useBulkManageTicketsMutation';
import { getBulkManageResultCounts } from '../utils/bulkManageResults';
import { PlayerSupportSpamChange } from '../utils/spamTicketCache';
import { getTicketId } from '../utils/ticketSelection';
import PlayerSupportArchiveConfirmDialog from './PlayerSupportArchiveConfirmDialog';
import PlayerSupportBulkReplyDialog from './PlayerSupportBulkReplyDialog';
import { PlayerSupportTableHeaderCheckbox } from './PlayerSupportTableCheckbox';

interface PlayerSupportBulkActionsProps {
  universeId: number;
  selectedStatus: TicketStatus;
  /** The Marked as spam tab, whose tickets can't be replied to or archived. */
  isSpamTab: boolean;
  isMobile: boolean;
  /** Exits the card layout's selection mode, which the caller owns. */
  onExitSelectionMode: () => void;
  onArchived: (archivedCount: number) => void;
  onSpamChange: (change: PlayerSupportSpamChange, count: number) => void;
}

const SNACKBAR_ANCHOR = { vertical: 'bottom', horizontal: 'center' } as const;

const SPAM_CHANGE_BY_ACTION: Partial<
  Record<BulkManageCreatorTicketsAction, PlayerSupportSpamChange>
> = {
  [BulkManageCreatorTicketsAction.MarkAsSpam]: PlayerSupportSpamChange.MarkedAsSpam,
  [BulkManageCreatorTicketsAction.MarkAsNotSpam]: PlayerSupportSpamChange.MarkedAsNotSpam,
  [BulkManageCreatorTicketsAction.Delete]: PlayerSupportSpamChange.Deleted,
};

/** Actions that move the tickets out of the current list, so their selection clears. */
const LIST_LEAVING_ACTIONS: ReadonlySet<BulkManageCreatorTicketsAction> = new Set([
  BulkManageCreatorTicketsAction.BulkReply,
  BulkManageCreatorTicketsAction.Archive,
  BulkManageCreatorTicketsAction.MarkAsSpam,
  BulkManageCreatorTicketsAction.MarkAsNotSpam,
  BulkManageCreatorTicketsAction.Delete,
]);

const PlayerSupportBulkActions: FunctionComponent<PlayerSupportBulkActionsProps> = ({
  universeId,
  selectedStatus,
  isSpamTab,
  isMobile,
  onExitSelectionMode,
  onArchived,
  onSpamChange,
}) => {
  const { translate } = useTranslation();
  const { value: isArchiveEnabled } = useFlag(enablePlayerSupportArchive);
  const { value: isSpamManagementEnabled } = useFlag(enablePlayerSupportSpamManagement);
  const showSnackbarMessage = useSnackbarAlert();
  const selectionStore = useTableSelectionContext<string, CreatorTicketSummary>();
  const selectionState = useSelectionStore<string, CreatorTicketSummary>();
  const { reset, toggleItem } = useSelectionActions<string, CreatorTicketSummary>();
  const { mutateAsync: manageTickets, isPending, variables } = useBulkManageTicketsMutation();
  const pendingAction = isPending ? variables?.action : undefined;
  const [isBulkReplyOpen, setIsBulkReplyOpen] = useState(false);
  const [isArchiveConfirmOpen, setIsArchiveConfirmOpen] = useState(false);
  const [archiveConfirmCount, setArchiveConfirmCount] = useState(0);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const selectedTickets = useMemo(
    () =>
      selectionState.data.items.filter(
        (ticket) =>
          ticket.creatorTicketId && selectionState.selectedMap.has(ticket.creatorTicketId),
      ),
    [selectionState],
  );
  const selectedCount = selectedTickets.length;
  const allSelectedRead =
    selectedCount > 0 && selectedTickets.every((ticket) => ticket.viewedByCreator === true);
  const allSelectedUnread =
    selectedCount > 0 && selectedTickets.every((ticket) => ticket.viewedByCreator !== true);
  const selectedCategories = new Set(selectedTickets.map((ticket) => ticket.category));
  const selectedCategory = selectedCategories.size === 1 ? selectedTickets[0]?.category : undefined;
  const canBulkReply =
    selectedCategory !== undefined &&
    selectedCategory !== TicketCategory.Invalid &&
    selectedStatus !== TicketStatus.Archived &&
    !isSpamTab;
  const categoryKey =
    selectedCategory && hasTicketCategoryTranslationKey(selectedCategory)
      ? TICKET_CATEGORY_TRANSLATION_KEY[selectedCategory]
      : undefined;
  const selectedCategoryLabel = categoryKey ? translate(categoryKey) : '';

  const reconcileSelection = useCallback(
    (response: BulkManageCreatorTicketsResponse, action: BulkManageCreatorTicketsAction) => {
      if (!LIST_LEAVING_ACTIONS.has(action)) {
        return;
      }

      const failedIds = new Set(
        (response.results ?? []).flatMap((result) =>
          result.resultStatus === BulkManageCreatorTicketResultStatus.Failed &&
          result.creatorTicketId
            ? [result.creatorTicketId]
            : [],
        ),
      );
      const failedCount = response.failedCount ?? failedIds.size;

      if (failedCount === 0) {
        reset();
        return;
      }

      if (failedIds.size > 0) {
        selectionStore.getSelectedViewableItems().forEach((ticket) => {
          if (!failedIds.has(getTicketId(ticket))) {
            toggleItem(ticket, false);
          }
        });
      }
    },
    [reset, selectionStore, toggleItem],
  );

  const showFailureMessage = useCallback(
    (succeededCount?: number, failedCount?: number) => {
      if ((succeededCount ?? 0) > 0 && (failedCount ?? 0) > 0) {
        showSnackbarMessage(
          'error',
          translate('Message.PlayerSupport.BulkActionPartialFailure', {
            succeeded: String(succeededCount),
            failed: String(failedCount),
          }),
          'standard',
          SNACKBAR_ANCHOR,
        );
        return;
      }

      showSnackbarMessage(
        'error',
        translate('Message.PlayerSupport.BulkActionFailure'),
        'standard',
        SNACKBAR_ANCHOR,
      );
    },
    [showSnackbarMessage, translate],
  );

  const showBulkReplySuccessMessage = useCallback(
    (count: number) => {
      showSnackbarMessage(
        'success',
        translate('Message.PlayerSupport.BulkRepliesSent', { count: String(count) }),
        'standard',
        SNACKBAR_ANCHOR,
      );
    },
    [showSnackbarMessage, translate],
  );

  const handleBulkAction = useCallback(
    async (action: BulkManageCreatorTicketsAction, response?: TicketResponse): Promise<boolean> => {
      const currentSelection = selectionStore.getSelectedViewableItems();
      const creatorTicketIds = currentSelection.flatMap((ticket) =>
        ticket.creatorTicketId ? [ticket.creatorTicketId] : [],
      );
      if (creatorTicketIds.length === 0) {
        return false;
      }

      unifiedLoggerClient.logClickEvent({
        eventName: 'playerSupport.bulkManage',
        parameters: {
          universeId: String(universeId),
          action,
          selectedCount: String(creatorTicketIds.length),
          ticketCategory: selectedCategory ?? '',
          replyType: response ?? '',
        },
      });

      try {
        const result = await manageTickets({
          universeId,
          creatorTicketIds,
          action,
          response,
        });
        reconcileSelection(result, action);

        const { succeededCount, failedCount } = getBulkManageResultCounts(result);
        if (failedCount > 0) {
          showFailureMessage(succeededCount, failedCount);
          return false;
        }

        const spamChange = SPAM_CHANGE_BY_ACTION[action];
        if (action === BulkManageCreatorTicketsAction.BulkReply) {
          showBulkReplySuccessMessage(succeededCount || creatorTicketIds.length);
        } else if (action === BulkManageCreatorTicketsAction.Archive) {
          onArchived(succeededCount || creatorTicketIds.length);
        } else if (spamChange) {
          onSpamChange(spamChange, succeededCount || creatorTicketIds.length);
        }
        return true;
      } catch {
        showFailureMessage();
        return false;
      }
    },
    [
      manageTickets,
      onArchived,
      onSpamChange,
      reconcileSelection,
      selectedCategory,
      selectionStore,
      showBulkReplySuccessMessage,
      showFailureMessage,
      universeId,
    ],
  );

  const openArchiveConfirm = () => {
    setArchiveConfirmCount(selectedCount);
    setIsArchiveConfirmOpen(true);
  };

  const handleConfirmArchive = useCallback(() => {
    setIsArchiveConfirmOpen(false);
    void handleBulkAction(BulkManageCreatorTicketsAction.Archive);
  }, [handleBulkAction]);

  const handleMarkAsSpam = useCallback(() => {
    void handleBulkAction(BulkManageCreatorTicketsAction.MarkAsSpam);
  }, [handleBulkAction]);

  const handleMarkAsNotSpam = useCallback(() => {
    void handleBulkAction(BulkManageCreatorTicketsAction.MarkAsNotSpam);
  }, [handleBulkAction]);

  const handleDelete = useCallback(() => {
    void handleBulkAction(BulkManageCreatorTicketsAction.Delete);
  }, [handleBulkAction]);

  const handleExitSelectionMode = useCallback(() => {
    reset();
    onExitSelectionMode();
  }, [onExitSelectionMode, reset]);

  const selectedLabel = translate('Label.PlayerSupport.SelectedCount', {
    count: String(selectedCount),
  });
  const selectAllLabel = translate('Action.PlayerSupport.SelectAll');
  const deselectAllLabel = translate('Action.PlayerSupport.DeselectAll');
  const markAsReadLabel = translate('Action.PlayerSupport.MarkAsRead');
  const markAsUnreadLabel = translate('Action.PlayerSupport.MarkAsUnread');
  const replyLabel = translate('Action.PlayerSupport.Reply');
  const archiveLabel = translate('Action.PlayerSupport.Archive');
  const deleteLabel = translate('Action.PlayerSupport.Delete');
  const canArchive = isArchiveEnabled && selectedStatus !== TicketStatus.Archived && !isSpamTab;
  const canReply = selectedStatus !== TicketStatus.Archived && !isSpamTab;
  const canMarkAsSpam =
    isSpamManagementEnabled && selectedStatus !== TicketStatus.Archived && !isSpamTab;
  const bulkReplyButton = (
    <Button
      variant='Emphasis'
      size='Medium'
      isDisabled={!canBulkReply || isPending}
      onClick={() => setIsBulkReplyOpen(true)}>
      {selectedCount === 1 ? replyLabel : translate('Action.PlayerSupport.BulkReply')}
    </Button>
  );

  const bulkReplyDialog =
    canBulkReply && selectedCategory ? (
      <PlayerSupportBulkReplyDialog
        open={isBulkReplyOpen}
        category={selectedCategory}
        categoryLabel={selectedCategoryLabel}
        selectedCount={selectedCount}
        isPending={isPending}
        universeId={universeId}
        onOpenChange={setIsBulkReplyOpen}
        onSend={(response) => handleBulkAction(BulkManageCreatorTicketsAction.BulkReply, response)}
      />
    ) : null;

  const archiveConfirmDialog = canArchive ? (
    <PlayerSupportArchiveConfirmDialog
      open={isArchiveConfirmOpen}
      count={archiveConfirmCount}
      onOpenChange={setIsArchiveConfirmOpen}
      onConfirm={handleConfirmArchive}
    />
  ) : null;

  // The card layout pins its actions to the bottom of the viewport.
  if (isMobile) {
    const bulkSelectionLabel = selectedCount === 0 ? selectAllLabel : deselectAllLabel;

    return (
      <div className='bg-surface-100 padding-x-large padding-y-small [position:fixed] [bottom:0] [left:0] [right:0] [z-index:1]'>
        <div className='items-center gap-small flex'>
          <div className='items-center gap-medium shrink-0 flex'>
            <IconButton
              icon='icon-regular-chevron-large-left'
              ariaLabel={translate('Action.BackToSupportRequests')}
              variant='Utility'
              size='Small'
              isDisabled={isPending}
              onClick={handleExitSelectionMode}
            />
            <PlayerSupportTableHeaderCheckbox
              ariaLabel={bulkSelectionLabel}
              label={bulkSelectionLabel}
              isDisabled={isPending}
            />
          </div>
          <span
            className='content-emphasis text-label-medium text-align-x-right grow-1'
            aria-label={selectedCount > 0 ? selectedLabel : undefined}>
            {selectedCount > 0 ? selectedCount : null}
          </span>
          {canReply && (
            <Button
              variant='Emphasis'
              size='Small'
              isDisabled={!canBulkReply || isPending}
              onClick={() => setIsBulkReplyOpen(true)}>
              {replyLabel}
            </Button>
          )}
          <Popover open={isMoreMenuOpen} onOpenChange={setIsMoreMenuOpen}>
            <PopoverTrigger asChild>
              <IconButton
                icon='icon-filled-three-dots-vertical'
                ariaLabel={translate('Action.More')}
                variant='Utility'
                size='Small'
                isDisabled={selectedCount === 0 || isPending}
              />
            </PopoverTrigger>
            <PopoverContent
              side='top'
              align='end'
              className='width-[232px]'
              ariaLabel={translate('Action.More')}>
              <Menu size='Medium'>
                <MenuSection>
                  {isSpamTab && (
                    <MenuItem
                      value='mark-as-not-spam'
                      title={translate('Action.PlayerSupport.MarkAsNotSpam')}
                      disabled={selectedCount === 0 || isPending}
                      onSelect={handleMarkAsNotSpam}
                    />
                  )}
                  <MenuItem
                    value='mark-as-read'
                    title={markAsReadLabel}
                    disabled={selectedCount === 0 || allSelectedRead || isPending}
                    onSelect={() => {
                      void handleBulkAction(BulkManageCreatorTicketsAction.MarkAsRead);
                    }}
                  />
                  <MenuItem
                    value='mark-as-unread'
                    title={markAsUnreadLabel}
                    disabled={selectedCount === 0 || allSelectedUnread || isPending}
                    onSelect={() => {
                      void handleBulkAction(BulkManageCreatorTicketsAction.MarkAsUnread);
                    }}
                  />
                  {canArchive && (
                    <MenuItem
                      value='archive'
                      title={archiveLabel}
                      disabled={selectedCount === 0 || isPending}
                      onSelect={() => {
                        setIsMoreMenuOpen(false);
                        openArchiveConfirm();
                      }}
                    />
                  )}
                  {canMarkAsSpam && (
                    <MenuItem
                      value='mark-as-spam'
                      title={translate('Action.PlayerSupport.MarkAsSpam')}
                      disabled={selectedCount === 0 || isPending}
                      onSelect={handleMarkAsSpam}
                    />
                  )}
                  {isSpamTab && (
                    <MenuItem
                      value='delete'
                      title={deleteLabel}
                      disabled={selectedCount === 0 || isPending}
                      onSelect={handleDelete}
                    />
                  )}
                </MenuSection>
              </Menu>
            </PopoverContent>
          </Popover>
        </div>
        {bulkReplyDialog}
        {archiveConfirmDialog}
      </div>
    );
  }

  return (
    <div className='items-center gap-medium flex'>
      <span
        className='content-default text-label-medium'
        style={{ fontVariantNumeric: 'tabular-nums' }}>
        {selectedLabel}
      </span>
      {isSpamTab && (
        <Button
          variant='Standard'
          size='Medium'
          isDisabled={isPending}
          isLoading={pendingAction === BulkManageCreatorTicketsAction.MarkAsNotSpam}
          onClick={handleMarkAsNotSpam}>
          {translate('Action.PlayerSupport.MarkAsNotSpam')}
        </Button>
      )}
      {canReply &&
        (canBulkReply ? (
          bulkReplyButton
        ) : (
          <Tooltip
            position='top-center'
            delayDurationMs={0}
            title={translate('Description.PlayerSupport.BulkReplySameCategory')}>
            <TooltipTrigger asChild>
              <span>{bulkReplyButton}</span>
            </TooltipTrigger>
          </Tooltip>
        ))}
      <Button
        variant='Standard'
        size='Medium'
        isDisabled={allSelectedRead || isPending}
        onClick={() => {
          void handleBulkAction(BulkManageCreatorTicketsAction.MarkAsRead);
        }}>
        {markAsReadLabel}
      </Button>
      <Button
        variant='Standard'
        size='Medium'
        isDisabled={allSelectedUnread || isPending}
        onClick={() => {
          void handleBulkAction(BulkManageCreatorTicketsAction.MarkAsUnread);
        }}>
        {markAsUnreadLabel}
      </Button>
      {canArchive && (
        <Button
          variant='Standard'
          size='Medium'
          isDisabled={isPending}
          isLoading={pendingAction === BulkManageCreatorTicketsAction.Archive}
          onClick={openArchiveConfirm}>
          {archiveLabel}
        </Button>
      )}
      {canMarkAsSpam && (
        <Button
          variant='Standard'
          size='Medium'
          isDisabled={isPending}
          isLoading={pendingAction === BulkManageCreatorTicketsAction.MarkAsSpam}
          onClick={handleMarkAsSpam}>
          {translate('Action.PlayerSupport.MarkAsSpam')}
        </Button>
      )}
      {isSpamTab && (
        <Button
          variant='Standard'
          size='Medium'
          isDisabled={isPending}
          isLoading={pendingAction === BulkManageCreatorTicketsAction.Delete}
          onClick={handleDelete}>
          {deleteLabel}
        </Button>
      )}
      {bulkReplyDialog}
      {archiveConfirmDialog}
    </div>
  );
};

export default PlayerSupportBulkActions;
