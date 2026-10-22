import type { KeyboardEvent, ReactNode } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { Badge, Button, clsx, Skeleton } from '@rbx/foundation-ui';
import type { Locale } from '@rbx/intl';
import { useTranslation } from '@rbx/intl';
import { ArrowDownwardIcon, ArrowUpwardIcon } from '@rbx/ui';
import {
  CreatorTicketUpdateTimeSortOrder,
  TicketStatus,
  type CreatorTicketSummary,
} from '@modules/clients/creatorCommunication';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import {
  hasTicketCategoryTranslationKey,
  TICKET_CATEGORY_TRANSLATION_KEY,
} from '../constants/ticketLabels';
import { BULK_MANAGE_TICKETS_MUTATION_KEY } from '../hooks/useBulkManageTicketsMutation';
import type useTicketTitleTranslations from '../hooks/useTicketTitleTranslations';
import type { PlayerSupportSpamChange } from '../utils/spamTicketCache';
import {
  PlayerSupportTableHeaderCheckbox,
  PlayerSupportTableRowCheckbox,
} from './PlayerSupportTableCheckbox';
import TicketActionsMenu from './TicketActionsMenu';

interface PlayerSupportTableProps {
  tickets: CreatorTicketSummary[];
  translation: ReturnType<typeof useTicketTitleTranslations>;
  universeId: number;
  locale: Locale;
  isMobile: boolean;
  isBulkManagementEnabled: boolean;
  /** Whether the card layout is in selection mode; only the card layout reads it. */
  isSelectionMode: boolean;
  onTicketClick: (ticketId: string, category?: string) => void;
  onEnterSelectionMode: () => void;
  /** The card layout's bulk actions, which pin themselves to the bottom of the viewport. */
  bulkActions?: ReactNode;
  /** Rendered trailing the `Select` button on the card layout. */
  trailingActions?: ReactNode;
  updateTimeSortOrder: CreatorTicketUpdateTimeSortOrder;
  onSortOrderChange: () => void;
  onTicketArchived: () => void;
  onTicketSpamChange: (change: PlayerSupportSpamChange) => void;
}

interface TicketRowProps {
  ticket: CreatorTicketSummary;
  translation: PlayerSupportTableProps['translation'];
  universeId: number;
  locale: Locale;
  isBulkManagementEnabled: boolean;
  isSelectionDisabled: boolean;
  onClick: (ticketId: string, category?: string) => void;
  onArchived: () => void;
  onSpamChange: (change: PlayerSupportSpamChange) => void;
}

const TicketRow = ({
  ticket,
  translation,
  universeId,
  locale,
  isBulkManagementEnabled,
  isSelectionDisabled,
  onClick,
  onArchived,
  onSpamChange,
}: TicketRowProps) => {
  const { translate } = useTranslation();
  const categoryKey =
    ticket.category && hasTicketCategoryTranslationKey(ticket.category)
      ? TICKET_CATEGORY_TRANSLATION_KEY[ticket.category]
      : undefined;
  const categoryLabel = categoryKey ? translate(categoryKey) : (ticket.category ?? '');
  const isReportedToRoblox = ticket.reportedToRoblox === true;
  const isForwardedToRoblox = ticket.forwardedToRoblox === true;
  const isContentHidden = isReportedToRoblox || isForwardedToRoblox;
  const ticketId = ticket.creatorTicketId ?? '';
  const translatedTitle = translation.getTitle(ticketId);
  const displayTitle = isContentHidden
    ? translate('Label.PlayerSupport.ContentHidden')
    : (translatedTitle ?? ticket.title ?? '');

  const handleClick = () => {
    if (ticket.creatorTicketId) {
      onClick(ticket.creatorTicketId, ticket.category);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleClick();
    }
  };

  return (
    <tr
      className='group cursor-pointer height-1500 [border-bottom:var(--stroke-thin)_solid_var(--color-stroke-default)] last:[border-bottom:none] hover:bg-[var(--color-state-hover)]'
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={displayTitle}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `<tr>` cannot be replaced with `<a>`; the row is intentionally clickable.
      role='link'
      tabIndex={0}>
      <td className='width-[1%] padding-left-medium padding-right-none'>
        <span className='items-center justify-center size-200 shrink-0 flex'>
          {!ticket.viewedByCreator && (
            <span className='bg-action-emphasis size-200 radius-circle' />
          )}
        </span>
      </td>
      {isBulkManagementEnabled && (
        <td className='width-[1%] padding-none'>
          <PlayerSupportTableRowCheckbox
            ticket={ticket}
            ariaLabel={displayTitle}
            isDisabled={isSelectionDisabled}
            cellHitAreaClassName='height-1500'
          />
        </td>
      )}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the row is labeled via aria-label above; the visible title text is nested in an inner flex div, deeper than the rule's lookup depth. */}
      <td className='content-default text-body-medium max-width-0 padding-left-small padding-right-medium'>
        <div className='items-center min-width-0 gap-small flex'>
          <div className='items-center min-width-0 grow-1 gap-medium flex'>
            {isReportedToRoblox && (
              <Badge
                label={translate('Label.PlayerSupport.ReportedByYou')}
                variant='Alert'
                icon='icon-filled-flag'
              />
            )}
            {isForwardedToRoblox && !isReportedToRoblox && (
              <Badge
                label={translate('Label.PlayerSupport.ForwardedToRoblox')}
                variant='Alert'
                icon='icon-filled-flag'
              />
            )}
            {translation.isPending(ticketId) && !isContentHidden ? (
              <output
                aria-label={translate('Action.Translating')}
                className='min-width-0 width-full clip'>
                <Skeleton width='100%' height={12} />
              </output>
            ) : (
              <span className='text-no-wrap text-truncate-end min-width-0'>{displayTitle}</span>
            )}
          </div>
        </div>
      </td>
      <td className='text-no-wrap padding-x-medium'>
        <Badge label={categoryLabel} variant='Neutral' className='height-600' />
      </td>
      <td className='content-muted text-body-medium text-no-wrap padding-x-medium'>
        {ticket.updateTime ? formatDate(ticket.updateTime, locale) : ''}
      </td>
      <td className='width-[1%] padding-x-medium'>
        {ticket.creatorTicketId &&
          (ticket.status !== TicketStatus.Archived || translation.canTranslateTicket(ticketId)) &&
          !isForwardedToRoblox && (
            <TicketActionsMenu
              universeId={universeId}
              ticketId={ticket.creatorTicketId}
              canManage={ticket.status !== TicketStatus.Archived}
              onTranslationToggle={
                translation.canTranslateTicket(ticketId) ? translation.toggleTicket : undefined
              }
              hasTranslation={Boolean(translatedTitle)}
              isTranslationDisabled={translation.isTicketDisabled(ticketId)}
              surface='list'
              isPotentialSpam={ticket.isPotentialSpam === true}
              onArchived={onArchived}
              onSpamChange={onSpamChange}
            />
          )}
      </td>
    </tr>
  );
};

interface MobileTicketCardProps {
  ticket: CreatorTicketSummary;
  translation: PlayerSupportTableProps['translation'];
  universeId: number;
  locale: Locale;
  isSelectionMode: boolean;
  isSelectionDisabled: boolean;
  onClick: (ticketId: string, category?: string) => void;
  onArchived: () => void;
  onSpamChange: (change: PlayerSupportSpamChange) => void;
}

const MobileTicketCard = ({
  ticket,
  translation,
  universeId,
  locale,
  isSelectionMode,
  isSelectionDisabled,
  onClick,
  onArchived,
  onSpamChange,
}: MobileTicketCardProps) => {
  const { translate } = useTranslation();
  const categoryKey =
    ticket.category && hasTicketCategoryTranslationKey(ticket.category)
      ? TICKET_CATEGORY_TRANSLATION_KEY[ticket.category]
      : undefined;
  const categoryLabel = categoryKey ? translate(categoryKey) : (ticket.category ?? '');
  const isReportedToRoblox = ticket.reportedToRoblox === true;
  const isForwardedToRoblox = ticket.forwardedToRoblox === true;
  const isContentHidden = isReportedToRoblox || isForwardedToRoblox;
  const ticketId = ticket.creatorTicketId ?? '';
  const translatedTitle = translation.getTitle(ticketId);
  const displayTitle = isContentHidden
    ? translate('Label.PlayerSupport.ContentHidden')
    : (translatedTitle ?? ticket.title ?? '');

  const handleClick = () => {
    if (!isSelectionMode && ticket.creatorTicketId) {
      onClick(ticket.creatorTicketId, ticket.category);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!isSelectionMode && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      handleClick();
    }
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- this element is interactive only in normal card mode; selection mode intentionally removes link behavior.
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- this card is intentionally a clickable row, not an `<a>`.
      role={isSelectionMode ? 'group' : 'link'}
      aria-label={displayTitle}
      tabIndex={isSelectionMode ? undefined : 0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`${isSelectionMode ? '' : 'cursor-pointer'} gap-medium flex flex-col`}>
      <div
        className={`padding-x-large padding-y-small radius-medium ${
          isSelectionMode ? 'bg-surface-100' : 'bg-shift-300'
        }`}>
        <div className='items-center justify-between gap-small flex'>
          <div
            className={clsx(
              'items-center min-width-0 grow-1 flex [transition:gap_300ms_ease] motion-reduce:[transition:none]',
              isSelectionMode ? 'gap-large' : 'gap-[0px]',
            )}>
            <span
              className={clsx(
                'clip shrink-0 motion-reduce:[transition:none]',
                isSelectionMode
                  ? 'visible max-width-800 opacity-[1] [transition:max-width_300ms_ease,opacity_300ms_ease,visibility_0s_linear_0s]'
                  : 'invisible max-width-0 opacity-[0] [transition:max-width_300ms_ease,opacity_300ms_ease,visibility_0s_linear_300ms]',
              )}
              aria-hidden={!isSelectionMode}>
              <PlayerSupportTableRowCheckbox
                ticket={ticket}
                ariaLabel={displayTitle}
                isDisabled={isSelectionDisabled || !isSelectionMode}
              />
            </span>
            <div className='items-start min-width-0 grow-1 gap-xsmall flex flex-col'>
              {isReportedToRoblox && (
                /* TODO: update this to 20% opacity when Foundation Web is updated. */
                <Badge
                  label={translate('Label.PlayerSupport.ReportedByYou')}
                  variant='Alert'
                  icon='icon-filled-flag'
                />
              )}
              {isForwardedToRoblox && !isReportedToRoblox && (
                <Badge
                  label={translate('Label.PlayerSupport.ForwardedToRoblox')}
                  variant='Alert'
                  icon='icon-filled-flag'
                />
              )}
              <span className='items-center min-width-0 width-full gap-xsmall flex'>
                <span className='content-emphasis text-body-medium min-width-0 grow-1 clip [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]'>
                  {translation.isPending(ticketId) && !isContentHidden ? (
                    <output aria-label={translate('Action.Translating')}>
                      <Skeleton width='100%' height={12} />
                    </output>
                  ) : (
                    displayTitle
                  )}
                </span>
                {!ticket.viewedByCreator && (
                  <span
                    className='bg-action-emphasis size-200 radius-circle shrink-0'
                    aria-hidden='true'
                  />
                )}
              </span>
            </div>
          </div>
          {ticket.creatorTicketId &&
          (ticket.status !== TicketStatus.Archived || translation.canTranslateTicket(ticketId)) &&
          !isForwardedToRoblox ? (
            <TicketActionsMenu
              universeId={universeId}
              ticketId={ticket.creatorTicketId}
              alwaysVisible
              canManage={ticket.status !== TicketStatus.Archived}
              onTranslationToggle={
                translation.canTranslateTicket(ticketId) ? translation.toggleTicket : undefined
              }
              hasTranslation={Boolean(translatedTitle)}
              isTranslationDisabled={translation.isTicketDisabled(ticketId)}
              surface='list'
              isPotentialSpam={ticket.isPotentialSpam === true}
              onArchived={onArchived}
              onSpamChange={onSpamChange}
            />
          ) : (
            <span className='size-800 shrink-0' aria-hidden />
          )}
        </div>
      </div>
      <div className='padding-x-xxlarge gap-medium flex flex-col'>
        <div className='items-center justify-between flex'>
          <span className='content-emphasis text-body-medium'>
            {translate('Label.PlayerSupport.Filter.Category')}
          </span>
          <Badge label={categoryLabel} variant='Neutral' />
        </div>
        <div className='items-center justify-between flex'>
          <span className='content-emphasis text-body-medium'>
            {translate('Label.DetailsSidebar.LastUpdated')}
          </span>
          <span className='content-default text-body-medium'>
            {ticket.updateTime ? formatDate(ticket.updateTime, locale) : ''}
          </span>
        </div>
      </div>
    </div>
  );
};

const PlayerSupportTable = ({
  tickets,
  translation,
  universeId,
  locale,
  isMobile,
  isBulkManagementEnabled,
  isSelectionMode,
  onTicketClick,
  onEnterSelectionMode,
  bulkActions,
  trailingActions,
  updateTimeSortOrder,
  onSortOrderChange,
  onTicketArchived,
  onTicketSpamChange,
}: PlayerSupportTableProps) => {
  const { translate } = useTranslation();
  // Selection freezes until a bulk action settles. The actions live outside this table,
  // hence the shared mutation key.
  const isBulkActionPending = useIsMutating({ mutationKey: BULK_MANAGE_TICKETS_MUTATION_KEY }) > 0;
  const isCardSelectionMode = isBulkManagementEnabled && isSelectionMode;

  if (isMobile) {
    return (
      <>
        {(isBulkManagementEnabled || trailingActions) && (
          <div className='items-center justify-between margin-top-medium gap-medium flex'>
            {isBulkManagementEnabled && (
              <Button
                variant='SoftEmphasis'
                size='Small'
                isDisabled={isSelectionMode || isBulkActionPending}
                onClick={onEnterSelectionMode}>
                {translate('Action.PlayerSupport.Select')}
              </Button>
            )}
            {trailingActions}
          </div>
        )}
        <div
          className={`margin-top-medium gap-[var(--size-1000)] flex flex-col ${
            isCardSelectionMode ? 'padding-bottom-[56px]' : ''
          }`}>
          {tickets.map((ticket, index) => (
            <MobileTicketCard
              key={ticket.creatorTicketId ?? `ticket-${index}`}
              ticket={ticket}
              translation={translation}
              universeId={universeId}
              locale={locale}
              isSelectionMode={isCardSelectionMode}
              isSelectionDisabled={isBulkActionPending}
              onClick={onTicketClick}
              onArchived={onTicketArchived}
              onSpamChange={onTicketSpamChange}
            />
          ))}
        </div>
        {isCardSelectionMode && bulkActions}
      </>
    );
  }

  return (
    <div className='stroke-default margin-top-medium stroke-thin radius-large clip'>
      <table className='width-full ![border-collapse:collapse]'>
        <thead>
          <tr className='height-1200 [border-bottom:var(--stroke-thin)_solid_var(--color-stroke-default)]'>
            <th className='width-[1%] padding-left-medium padding-right-none' aria-hidden='true'>
              <span className='size-200 shrink-0 block' />
            </th>
            {isBulkManagementEnabled && (
              <th className='width-[1%] padding-none'>
                <PlayerSupportTableHeaderCheckbox
                  ariaLabel={translate('Title.Table.Details')}
                  isDisabled={isBulkActionPending}
                  cellHitAreaClassName='height-1200'
                />
              </th>
            )}
            <th className='content-emphasis text-label-medium text-align-x-left width-[50%] padding-left-small padding-right-medium'>
              {translate('Title.Table.Details')}
            </th>
            <th className='content-emphasis text-label-medium text-no-wrap text-align-x-left width-[176px] padding-x-medium'>
              {translate('Label.PlayerSupport.Filter.Category')}
            </th>
            <th
              className='content-emphasis text-label-medium text-no-wrap text-align-x-left width-[176px] padding-x-medium'
              aria-sort={
                updateTimeSortOrder === CreatorTicketUpdateTimeSortOrder.Asc
                  ? 'ascending'
                  : 'descending'
              }>
              <div className='items-center gap-xsmall flex flex-row no-wrap'>
                {translate('Label.DetailsSidebar.LastUpdated')}
                {/* oxlint-disable-next-line react/forbid-elements -- IconButton adds a circular hover background and its own arrow, this sort control needs a bare arrow inline with the header text. */}
                <button
                  type='button'
                  className='items-center bg-none stroke-none padding-none margin-none cursor-pointer content-inherit flex focus-visible:outline-focus'
                  aria-label={translate('Label.DetailsSidebar.LastUpdated')}
                  onClick={onSortOrderChange}>
                  {updateTimeSortOrder === CreatorTicketUpdateTimeSortOrder.Asc ? (
                    <ArrowUpwardIcon className='content-default' fontSize='small' color='action' />
                  ) : (
                    <ArrowDownwardIcon
                      className='content-default'
                      fontSize='small'
                      color='action'
                    />
                  )}
                </button>
              </div>
            </th>
            <th className='width-[1%] padding-x-medium' aria-hidden='true' />
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket, index) => (
            <TicketRow
              key={ticket.creatorTicketId ?? `ticket-${index}`}
              ticket={ticket}
              translation={translation}
              universeId={universeId}
              locale={locale}
              isBulkManagementEnabled={isBulkManagementEnabled}
              isSelectionDisabled={isBulkActionPending}
              onClick={onTicketClick}
              onArchived={onTicketArchived}
              onSpamChange={onTicketSpamChange}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default PlayerSupportTable;
