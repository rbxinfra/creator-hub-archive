import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  clsx,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import DisabledActionTooltip, {
  dismissDisabledActionTooltips,
  type DisabledActionTooltipLink,
} from '../../components/DisabledActionTooltip';

export interface MatchRowActionDescriptor {
  id: string;
  label: string;
  onClick: () => void;
  disabledReason?: string;
  disabledReasonLink?: DisabledActionTooltipLink;
  variant?: 'Emphasis' | 'Standard';
}

export const MatchRowActionButton = ({
  action,
  onAction,
  size = 'Small',
}: {
  action: MatchRowActionDescriptor;
  onAction: (action: MatchRowActionDescriptor) => void;
  size?: 'Small' | 'Medium';
}) => {
  const isDisabled = Boolean(action.disabledReason);
  const button = (ariaDescribedBy?: string) => (
    <Button
      type='button'
      size={size}
      variant={action.variant ?? 'Standard'}
      isDisabled={isDisabled}
      aria-describedby={ariaDescribedBy}
      onPointerEnter={isDisabled ? undefined : dismissDisabledActionTooltips}
      onMouseEnter={isDisabled ? undefined : dismissDisabledActionTooltips}
      onClick={() => onAction(action)}>
      {action.label}
    </Button>
  );

  if (!action.disabledReason) {
    return button();
  }

  return (
    <DisabledActionTooltip
      reason={action.disabledReason}
      link={action.disabledReasonLink}
      position='top-center'>
      {(ariaProps) => button(ariaProps['aria-describedby'])}
    </DisabledActionTooltip>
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
  const openedWithPointerRef = useRef(false);
  const closedFromOcclusionRef = useRef(false);
  const actionsLabel = tPendingTranslation(
    'Match actions',
    'Accessible label for the actions available for one Unified Matches result.',
    translationKey('Label.MatchActions', TranslationNamespace.AgreementsManager),
  );
  const handleOpenChange = useCallback((open: boolean) => {
    if (open) {
      closedFromOcclusionRef.current = false;
    }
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
  const handleOpenAutoFocus = useCallback((event: Event) => {
    if (openedWithPointerRef.current) {
      event.preventDefault();
    }
    openedWithPointerRef.current = false;
  }, []);
  const handleCloseAutoFocus = useCallback((event: Event) => {
    if (closedFromOcclusionRef.current) {
      event.preventDefault();
      closedFromOcclusionRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const scrollContainer = document.getElementById(SCROLL_CONTAINER_ID);
    const trigger = triggerRef.current;
    const stickyScope = trigger?.closest('[data-unified-matches-sticky-scope]');
    const tableRegion = trigger?.closest('[data-unified-matches-table-region]');
    const tableScroller = trigger?.closest('table')?.parentElement;
    const selectionBar = stickyScope?.querySelector('[data-unified-matches-selection-bar-sticky]');
    const tableHeader = tableRegion?.querySelector(
      '[data-unified-matches-sticky-header-container]',
    );
    const dismissWhenOccluded = () => {
      if (!scrollContainer || !trigger) {
        return;
      }

      const triggerRect = trigger.getBoundingClientRect();
      const scrollContainerRect = scrollContainer.getBoundingClientRect();
      const tableScrollerRect = tableScroller?.getBoundingClientRect();
      const stickyBottom = Math.max(
        selectionBar?.getBoundingClientRect().bottom ?? scrollContainerRect.top,
        tableHeader?.getBoundingClientRect().bottom ?? scrollContainerRect.top,
      );
      const isOutsideViewport =
        triggerRect.bottom <= scrollContainerRect.top ||
        triggerRect.top >= scrollContainerRect.bottom ||
        (tableScrollerRect != null &&
          (triggerRect.right <= tableScrollerRect.left ||
            triggerRect.left >= tableScrollerRect.right));
      if (triggerRect.bottom <= stickyBottom || isOutsideViewport) {
        closedFromOcclusionRef.current = true;
        setIsOpen(false);
      }
    };

    scrollContainer?.addEventListener('scroll', dismissWhenOccluded, { passive: true });
    tableScroller?.addEventListener('scroll', dismissWhenOccluded, { passive: true });
    return () => {
      scrollContainer?.removeEventListener('scroll', dismissWhenOccluded);
      tableScroller?.removeEventListener('scroll', dismissWhenOccluded);
    };
  }, [isOpen]);

  return (
    <div
      role='presentation'
      className={clsx(
        'flex justify-center',
        isOpen &&
          'bg-surface-0 radius-medium padding-small [border-top-left-radius:0] [border-bottom-left-radius:0]',
      )}
      onClick={stopPropagation}
      onKeyDown={stopPropagation}>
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
            onPointerDown={() => {
              openedWithPointerRef.current = true;
            }}
          />
        </PopoverTrigger>
        <PopoverContent
          ariaLabel={actionsLabel}
          side='left'
          align='center'
          sideOffset={0}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={handleCloseAutoFocus}
          className='flex items-center gap-xsmall bg-surface-0 radius-medium padding-small [z-index:1046!important]'>
          <MatchRowActionButtons actions={actions} onAction={handleAction} />
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default MatchRowActions;
