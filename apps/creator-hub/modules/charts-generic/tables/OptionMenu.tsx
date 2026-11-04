import { useState, useCallback } from 'react';
import NextLink from 'next/link';
import {
  clsx,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ActionCellAction, TTableActionColor } from './types/GenericTableType';

const optionColors: Record<TTableActionColor, string> = {
  primary: 'content-emphasis',
  error: 'content-system-alert dark:content-[var(--color-extended-red-700)]',
  info: 'content-[var(--color-extended-blue-800)] dark:content-[var(--color-extended-blue-600)]',
  success: 'content-[var(--color-extended-green-800)] dark:content-system-success',
  warning: 'content-[var(--color-extended-yellow-800)] dark:content-system-warning',
};

type OptionMenuProps<TActionType extends string, TActionOn = string> = {
  options: ActionCellAction<TActionType, TActionOn>[];
  selectedOptions?: ActionCellAction<TActionType, TActionOn>[];
  onSelected: (given: ActionCellAction<TActionType, TActionOn>) => void;
};

const OptionMenu = <TActionType extends string, TActionOn>({
  options,
  selectedOptions,
  onSelected,
}: OptionMenuProps<TActionType, TActionOn>) => {
  const [open, setOpen] = useState(false);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const moreLabel = tPendingTranslation(
    'More options',
    'Aria label for the more options menu button.',
    translationKey('Action.ExploreMode.MoreOptions', TranslationNamespace.Analytics),
  );
  const closeMenu = useCallback(() => setOpen(false), []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton
          data-testid='option-menu-icon-button'
          ariaLabel={moreLabel}
          icon='icon-filled-three-dots-vertical'
          size='Small'
          className='!inline-flex !size-700'
          variant='Utility'
        />
      </PopoverTrigger>
      <PopoverContent
        ariaLabel={moreLabel}
        side='bottom'
        align='end'
        sideOffset={0}
        alignOffset={14}
        className='!padding-none !bg-none !stroke-none ![box-shadow:none]'>
        <Menu size='Medium'>
          <MenuSection>
            {options.map((option) => {
              const { actionType, color, displayLabel, disabled, href } = option;
              const selected = selectedOptions?.some(
                (selectedOption) => selectedOption.actionType === actionType,
              );
              const commonProps = {
                value: actionType,
                title: displayLabel,
                disabled,
                'data-selected': selected ? true : undefined,
                className: clsx(
                  '!text-body-large min-height-1200 medium:min-height-0 [&_.foundation-web-menu-item-title]:content-inherit',
                  color && optionColors[color],
                  selected && 'bg-shift-200',
                ),
                onSelect: href
                  ? closeMenu
                  : () => {
                      onSelected(option);
                      closeMenu();
                    },
              };
              if (href && !disabled) {
                return (
                  <MenuItem key={actionType} {...commonProps} asChild>
                    <NextLink href={href} className='no-underline' />
                  </MenuItem>
                );
              }
              return href ? (
                <MenuItem key={actionType} {...commonProps} as='a' href={href} />
              ) : (
                <MenuItem key={actionType} {...commonProps} />
              );
            })}
          </MenuSection>
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

export default OptionMenu;
