import { type FunctionComponent, useState } from 'react';
import { Icon, List, ListItem, ListItemRadioAccessory } from '@rbx/foundation-ui';
import type { WalletTransferCopy } from './copy';
import type { WalletTransferRecipientAccount } from './transferTypes';

export const MaxRecipientAccounts = 5;

interface RecipientStepProps {
  copy: WalletTransferCopy;
  accounts: WalletTransferRecipientAccount[];
  selectedId: string | null;
  isLoading: boolean;
  isError: boolean;
  isArchiving: boolean;
  onSelect: (beneficiaryId: string) => void;
  onAdd: () => void;
  onArchive: (account: WalletTransferRecipientAccount) => void;
}

interface RecipientSelectionRowProps {
  account: WalletTransferRecipientAccount;
  deleteLabel: string;
  selected: boolean;
  onSelect: (id: string) => void;
  onArchive: (account: WalletTransferRecipientAccount) => void;
  isArchiving: boolean;
  divider?: boolean;
}

const RecipientSelectionRow: FunctionComponent<RecipientSelectionRowProps> = ({
  account,
  deleteLabel,
  selected,
  onSelect,
  onArchive,
  isArchiving,
  divider,
}) => {
  const [isRowHovered, setIsRowHovered] = useState(false);
  const [isRowFocused, setIsRowFocused] = useState(false);
  const [isDeleteHovered, setIsDeleteHovered] = useState(false);
  const shouldShowDelete = isRowHovered || isRowFocused || isArchiving;

  return (
    <div
      onMouseEnter={() => setIsRowHovered(true)}
      onMouseLeave={() => setIsRowHovered(false)}
      onFocus={() => setIsRowFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsRowFocused(false);
        }
      }}
      style={{ position: 'relative' }}>
      <ListItem
        isContained
        size='Medium'
        divider={divider ? 'Full' : 'None'}
        title={account.label}
        leading={
          <Icon name='icon-regular-building-bank' size='Medium' className='content-default' />
        }
        trailing={
          <div className='flex items-center justify-end' style={{ height: 32, width: 72 }}>
            <ListItemRadioAccessory isSelected={selected} />
          </div>
        }
        onSelect={() => onSelect(account.id)}
      />
      {shouldShowDelete ? (
        <button
          aria-label={deleteLabel}
          disabled={isArchiving}
          type='button'
          onMouseEnter={() => setIsDeleteHovered(true)}
          onMouseLeave={() => setIsDeleteHovered(false)}
          onClick={() => onArchive(account)}
          style={{
            alignItems: 'center',
            backgroundColor: isDeleteHovered ? 'var(--color-state-hover)' : 'transparent',
            border: 0,
            borderRadius: 'var(--radius-medium)',
            color: 'inherit',
            cursor: isArchiving ? 'default' : 'pointer',
            display: 'inline-flex',
            height: 32,
            justifyContent: 'center',
            margin: 0,
            opacity: isArchiving ? 0.5 : 1,
            padding: 0,
            position: 'absolute',
            right: 40,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 32,
          }}>
          <Icon name='icon-regular-trash-can' size='Small' className='content-default' />
        </button>
      ) : null}
    </div>
  );
};

export const RecipientStep: FunctionComponent<RecipientStepProps> = ({
  copy,
  accounts,
  selectedId,
  isLoading,
  isError,
  isArchiving,
  onSelect,
  onAdd,
  onArchive,
}) => {
  const isAtRecipientLimit = accounts.length >= MaxRecipientAccounts;
  const isAddDisabled = isArchiving || isLoading || isError || isAtRecipientLimit;

  return (
    <div className='flex flex-col' style={{ paddingTop: 12, width: '100%' }}>
      <List style={{ margin: 0, padding: 0, width: '100%' }}>
        {isLoading ? (
          <ListItem
            isContained
            size='Medium'
            divider='None'
            title={copy.loadingRecipientAccounts}
            className='cursor-default'
          />
        ) : null}
        {isError ? (
          <ListItem
            isContained
            size='Medium'
            divider='None'
            title={copy.recipientAccountsUnavailable}
            className='cursor-default'
          />
        ) : null}
        {!isLoading && !isError && accounts.length === 0 ? (
          <ListItem
            isContained
            size='Medium'
            divider='Full'
            title={copy.noRecipientAccounts}
            className='cursor-default'
          />
        ) : null}
        {accounts.map((account) => (
          <RecipientSelectionRow
            key={account.id}
            account={account}
            deleteLabel={copy.deleteRecipientAccountLabel(account.label)}
            selected={account.id === selectedId}
            onSelect={onSelect}
            onArchive={onArchive}
            isArchiving={isArchiving}
            divider
          />
        ))}
        <ListItem
          isContained
          size='Medium'
          divider='None'
          title={copy.addRecipientAction}
          className={isAddDisabled ? 'cursor-default' : undefined}
          onSelect={isAddDisabled ? undefined : onAdd}
          leading={<Icon name='icon-filled-plus-small' size='Medium' className='content-default' />}
        />
      </List>
      {isAtRecipientLimit ? (
        <span className='text-label-small content-default padding-top-small'>
          {copy.recipientAccountLimitReached(MaxRecipientAccounts)}
        </span>
      ) : null}
    </div>
  );
};
