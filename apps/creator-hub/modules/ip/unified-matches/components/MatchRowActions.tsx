import { useCallback, useId, useRef, useState } from 'react';
import {
  Button,
  clsx,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export interface MatchRowActionDescriptor {
  id: string;
  label: string;
  onClick: () => void;
  disabledReason?: string;
  variant?: 'Emphasis' | 'Standard';
}

const opaqueEmphasisBackground =
  '![background:linear-gradient(var(--color-action-emphasis-background),var(--color-action-emphasis-background)),var(--color-surface-0)]';
const opaqueStandardBackground =
  '![background:linear-gradient(var(--color-action-standard-background),var(--color-action-standard-background)),var(--color-surface-0)]';

export const MatchRowActionButton = ({
  action,
  onAction,
  size = 'Small',
}: {
  action: MatchRowActionDescriptor;
  onAction: (action: MatchRowActionDescriptor) => void;
  size?: 'Small' | 'Medium';
}) => {
  const disabledReasonId = useId();
  const isDisabled = Boolean(action.disabledReason);
  const button = (
    <Button
      type='button'
      size={size}
      variant={action.variant ?? 'Standard'}
      className={clsx(
        isDisabled && '!opacity-[1]',
        !isDisabled && action.variant === 'Emphasis'
          ? opaqueEmphasisBackground
          : opaqueStandardBackground,
      )}
      isDisabled={isDisabled}
      aria-describedby={action.disabledReason ? disabledReasonId : undefined}
      onClick={() => onAction(action)}>
      {action.label}
    </Button>
  );

  if (!action.disabledReason) {
    return button;
  }

  return (
    <>
      <Tooltip title={action.disabledReason} position='top-center'>
        <TooltipTrigger asChild>
          <span>{button}</span>
        </TooltipTrigger>
      </Tooltip>
      <VisuallyHidden id={disabledReasonId}>{action.disabledReason}</VisuallyHidden>
    </>
  );
};

export const MatchRowActionButtons = ({
  actions,
  onAction,
  size = 'Small',
}: {
  actions: readonly MatchRowActionDescriptor[];
  onAction?: (action: MatchRowActionDescriptor) => void;
  size?: 'Small' | 'Medium';
}) => {
  const handleAction = useCallback(
    (action: MatchRowActionDescriptor) => {
      (onAction ?? ((selectedAction: MatchRowActionDescriptor) => selectedAction.onClick()))(
        action,
      );
    },
    [onAction],
  );

  return actions.map((action) => (
    <MatchRowActionButton key={action.id} action={action} onAction={handleAction} size={size} />
  ));
};

const MatchRowActions = ({ actions }: { actions: readonly MatchRowActionDescriptor[] }) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const actionsLabel = tPendingTranslation(
    'Match actions',
    'Accessible label for the actions available for one Unified Matches result.',
    translationKey('Label.MatchActions', TranslationNamespace.AgreementsManager),
  );
  const handleOpenChange = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);
  const handleAction = useCallback((action: MatchRowActionDescriptor) => {
    setIsOpen(false);
    action.onClick();
  }, []);
  const stopPropagation = useCallback((event: React.SyntheticEvent) => {
    event.stopPropagation();
  }, []);

  return (
    <div role='presentation' onClick={stopPropagation} onKeyDown={stopPropagation}>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <IconButton
            ref={triggerRef}
            type='button'
            variant='Utility'
            size='Small'
            icon='icon-regular-three-dots-horizontal'
            ariaLabel={actionsLabel}
            isSelected={isOpen}
          />
        </PopoverTrigger>
        <PopoverContent
          ariaLabel={actionsLabel}
          side='left'
          align='center'
          className='flex items-center gap-xsmall padding-small'>
          <MatchRowActionButtons actions={actions} onAction={handleAction} />
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default MatchRowActions;
