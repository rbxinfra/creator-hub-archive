import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Button, ListItem, ListItemLeadingIcon, VisuallyHidden } from '@rbx/foundation-ui';

export type ListItemVerifyStatus = 'incomplete' | 'pending' | 'complete' | 'error';

const StatusIcons: Record<ListItemVerifyStatus, { name: TTailwindIconClass; className: string }> = {
  incomplete: { name: 'icon-regular-circle-i', className: 'content-default' },
  pending: { name: 'icon-regular-clock', className: 'content-default' },
  complete: { name: 'icon-filled-circle-check', className: 'content-emphasis' },
  error: { name: 'icon-filled-triangle-exclamation', className: 'content-system-alert' },
};

interface ListItemVerifyProps {
  title: string;
  description: string;
  /** The value already on file, e.g. a formatted birth date. */
  metadata?: string;
  status: ListItemVerifyStatus;
  /** Screen reader text for the status icon. */
  statusLabel: string;
  /** Omit for a detail that can't be changed once it's on file. */
  actionLabel?: string;
  /** "Edit" actions are de-emphasized relative to "Add". */
  isActionEmphasized?: boolean;
  /** Opens this URL in a new tab instead of calling `onAction`. */
  actionHref?: string;
  onAction?: () => void;
  isActionDisabled?: boolean;
  isActionLoading?: boolean;
  hasDivider: boolean;
}

const ListItemVerify = ({
  title,
  description,
  metadata,
  status,
  statusLabel,
  actionLabel,
  isActionEmphasized = false,
  actionHref,
  onAction,
  isActionDisabled = false,
  isActionLoading = false,
  hasDivider,
}: ListItemVerifyProps) => {
  const variant = isActionEmphasized ? 'SoftEmphasis' : 'Standard';
  const isDisabled = isActionDisabled || isActionLoading;
  const action =
    actionHref && !isDisabled ? (
      <Button
        as='a'
        href={actionHref}
        target='_blank'
        rel='noopener noreferrer'
        variant={variant}
        size='Small'
        icon='icon-regular-arrow-up-right-from-square'>
        {actionLabel}
      </Button>
    ) : (
      <Button
        type='button'
        variant={variant}
        size='Small'
        icon={actionHref ? 'icon-regular-arrow-up-right-from-square' : undefined}
        isLoading={isActionLoading}
        isDisabled={isDisabled}
        onClick={onAction}>
        {actionLabel}
      </Button>
    );
  const statusIcon = StatusIcons[status];

  return (
    <ListItem
      size='Medium'
      alignment='Top'
      isContained
      divider={hasDivider ? 'Full' : 'None'}
      title={title}
      metadata={metadata}
      description={description}
      leading={
        <>
          <ListItemLeadingIcon name={statusIcon.name} className={statusIcon.className} />
          <VisuallyHidden>{statusLabel}</VisuallyHidden>
        </>
      }
      trailing={actionLabel ? action : undefined}
    />
  );
};

export default ListItemVerify;
