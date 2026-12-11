import React, { createContext, useCallback, useId as useReactId, useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type {
  TTailwindBgClass,
  TTailwindGapClass,
  TTailwindGapXClass,
  TTailwindGapYClass,
  TTailwindHeightClass,
  TTailwindPaddingClass,
  TTailwindPaddingXClass,
  TTailwindPaddingYClass,
  TTailwindRadiusClass,
  TTailwindSizeClass,
  TTailwindStrokeClass,
  TTailwindTextBodyClass,
  TTailwindTextTitleClass,
} from '@rbx/foundation-tailwind/classes';
import { clsx } from '@rbx/foundation-ui';

export { clsx };

export const disabledOpacity = 'opacity-[0.5]';

export const interactable =
  'relative clip group/interactable focus-visible:outline-focus disabled:outline-none';

export const StateLayer = () => (
  <div
    role='presentation'
    className={clsx(
      'absolute',
      'inset-[0]',
      'transition-colors',
      'group-hover/interactable:bg-[var(--color-state-hover)]',
      'group-active/interactable:bg-[var(--color-state-press)]',
      'group-disabled/interactable:bg-none',
    )}
  />
);

export const useId = (prefix = ':r'): string => {
  const reactId = useReactId();
  return `${prefix}${reactId}`;
};

const TYPEAHEAD_TIMEOUT_MS = 500;
const LETTER_REGEX = /^[a-z0-9]$/i;

export type TTypeaheadOptions = {
  getItems: () => HTMLElement[];
  getLabel?: (element: HTMLElement) => string;
  isDisabled?: (element: HTMLElement) => boolean;
  getCurrentIndex?: (items: HTMLElement[]) => number;
  onMatch: (element: HTMLElement) => void;
};

const defaultGetLabel = (el: HTMLElement): string => el.dataset.label ?? '';

const defaultIsDisabled = (el: HTMLElement): boolean => el.getAttribute('aria-disabled') === 'true';

const defaultGetCurrentIndex = (items: HTMLElement[]): number => {
  const active = document.activeElement;
  return items.findIndex((el) => el === active || el.contains(active));
};

export function useTypeahead({
  getItems,
  getLabel = defaultGetLabel,
  isDisabled = defaultIsDisabled,
  getCurrentIndex = defaultGetCurrentIndex,
  onMatch,
}: TTypeaheadOptions) {
  const searchRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const isTypeaheadKey = useCallback((key: string) => LETTER_REGEX.test(key), []);

  const reset = useCallback(() => {
    clearTimeout(timerRef.current);
    searchRef.current = '';
  }, []);

  const handleTypeahead = useCallback(
    (key: string) => {
      clearTimeout(timerRef.current);
      const isStarting = searchRef.current.length === 0;
      searchRef.current += key.toLowerCase();
      timerRef.current = setTimeout(() => {
        searchRef.current = '';
      }, TYPEAHEAD_TIMEOUT_MS);

      const items = getItems();
      const search = searchRef.current;
      const currentIdx = getCurrentIndex(items);

      const enabledMatches = items
        .map((el, i) => ({ el, i }))
        .filter(({ el }) => {
          if (isDisabled(el)) {
            return false;
          }
          return getLabel(el).toLowerCase().startsWith(search);
        });

      if (enabledMatches.length === 0) {
        return;
      }

      const next = isStarting
        ? (enabledMatches.find(({ i }) => i > currentIdx) ?? enabledMatches[0])
        : (enabledMatches.find(({ i }) => i >= currentIdx) ?? enabledMatches[0]);

      if (next) {
        onMatch(next.el);
      }
    },
    [getItems, getLabel, isDisabled, getCurrentIndex, onMatch],
  );

  return { handleTypeahead, isTypeaheadKey, reset } as const;
}

export const dropdownSizes = ['XSmall', 'Small', 'Medium', 'Large'] as const;
export type TDropdownSize = (typeof dropdownSizes)[number];

export type TDropdownContext = {
  size: TDropdownSize;
  selectedValues?: string[];
  onItemSelect?: (value: string) => void;
  onContentKeyDown?: (e: ReactKeyboardEvent<HTMLElement>) => void;
  contentId?: string;
  labelId?: string;
  ariaLabel?: string;
  triggerWidth?: number;
  menuMaxHeight?: number;
};

export const DropdownContext = createContext<TDropdownContext | null>(null);

export const CHEVRON_SIZE_CLASS_BY_SIZE = {
  XSmall: 'size-300',
  Small: 'size-400',
  Medium: 'size-500',
  Large: 'size-600',
} as const satisfies Record<TDropdownSize, TTailwindSizeClass>;

export const PADDING_X_CLASS_BY_SIZE = {
  XSmall: 'padding-x-medium',
  Small: 'padding-x-medium',
  Medium: 'padding-x-medium',
  Large: 'padding-x-large',
} as const satisfies Record<TDropdownSize, TTailwindPaddingXClass>;

export const LABEL_CLASS_BY_SIZE = {
  XSmall: 'text-title-small',
  Small: 'text-title-small',
  Medium: 'text-title-medium',
  Large: 'text-title-large',
} as const satisfies Record<TDropdownSize, TTailwindTextTitleClass>;

export const TEXT_CLASS_BY_SIZE = {
  XSmall: 'text-body-small',
  Small: 'text-body-small',
  Medium: 'text-body-medium',
  Large: 'text-body-large',
} as const satisfies Record<TDropdownSize, TTailwindTextBodyClass>;

export const MENU_TEXT_CLASS_BY_SIZE = {
  XSmall: 'text-body-small',
  Small: 'text-body-small',
  Medium: 'text-body-medium',
  Large: 'text-body-large',
} as const satisfies Record<TDropdownSize, TTailwindTextBodyClass>;

export const GAP_CLASS_BY_SIZE = {
  XSmall: 'gap-xsmall',
  Small: 'gap-small',
  Medium: 'gap-small',
  Large: 'gap-small',
} as const satisfies Record<TDropdownSize, TTailwindGapClass>;

export const DROPDOWN_RADIUS_CLASS_BY_SIZE = {
  XSmall: 'radius-small',
  Small: 'radius-medium',
  Medium: 'radius-medium',
  Large: 'radius-medium',
} as const satisfies Record<TDropdownSize, TTailwindRadiusClass>;

export const HEIGHT_CLASS_BY_SIZE = {
  XSmall: 'height-600',
  Small: 'height-800',
  Medium: 'height-1000',
  Large: 'height-1200',
} as const satisfies Record<TDropdownSize, TTailwindHeightClass>;

export const MENU_RADIUS_CLASS_BY_SIZE = {
  XSmall: 'radius-medium',
  Small: 'radius-large',
  Medium: 'radius-large',
  Large: 'radius-large',
} as const satisfies Record<TDropdownSize, TTailwindRadiusClass>;

export const SECTION_PADDING_CLASS_BY_SIZE = {
  XSmall: 'padding-xsmall',
  Small: 'padding-small',
  Medium: 'padding-small',
  Large: 'padding-small',
} as const satisfies Record<TDropdownSize, TTailwindPaddingClass>;

export const MENU_PADDING_X_CLASS_BY_SIZE = {
  XSmall: 'padding-x-medium',
  Small: 'padding-x-medium',
  Medium: 'padding-x-medium',
  Large: 'padding-x-large',
} as const satisfies Record<TDropdownSize, TTailwindPaddingXClass>;

export const MENU_ITEM_PADDING_Y_CLASS_BY_SIZE = {
  XSmall: 'padding-y-xsmall',
  Small: 'padding-y-small',
  Medium: 'padding-y-small',
  Large: 'padding-y-medium',
} as const satisfies Record<TDropdownSize, TTailwindPaddingYClass>;

export const MENU_ITEM_GAP_X_CLASS_BY_SIZE = {
  XSmall: 'gap-x-medium',
  Small: 'gap-x-medium',
  Medium: 'gap-x-medium',
  Large: 'gap-x-large',
} as const satisfies Record<TDropdownSize, TTailwindGapXClass>;

export const MENU_ITEM_GAP_Y_CLASS_BY_SIZE = {
  XSmall: 'gap-y-xxsmall',
  Small: 'gap-y-xxsmall',
  Medium: 'gap-y-xsmall',
  Large: 'gap-y-xsmall',
} as const satisfies Record<TDropdownSize, TTailwindGapYClass>;

export const MENU_ITEM_RADIUS_CLASS_BY_SIZE = {
  XSmall: 'radius-small',
  Small: 'radius-medium',
  Medium: 'radius-medium',
  Large: 'radius-medium',
} as const satisfies Record<TDropdownSize, TTailwindRadiusClass>;

export const CHECK_ICON_SIZE_CLASS_BY_SIZE: Record<TDropdownSize, string> = {
  XSmall: 'size-[var(--icon-size-small)]',
  Small: 'size-[var(--icon-size-small)]',
  Medium: 'size-[var(--icon-size-medium)]',
  Large: 'size-[var(--icon-size-large)]',
};

export const CHECK_SLOT_WIDTH_CLASS_BY_SIZE: Record<TDropdownSize, string> = {
  XSmall: 'width-500',
  Small: 'width-600',
  Medium: 'width-700',
  Large: 'width-800',
};

export const CHECK_SLOT_HEIGHT_CLASS_BY_SIZE: Record<TDropdownSize, string> = {
  XSmall: 'height-400',
  Small: 'height-400',
  Medium: 'height-500',
  Large: 'height-600',
};

export const inputVariants = ['Standard', 'Contrast', 'Utility'] as const;
export type TInputVariant = (typeof inputVariants)[number];

export const BACKGROUND_CLASS_BY_INPUT_VARIANT = {
  Standard: 'bg-none',
  Contrast: 'bg-shift-200',
  Utility: 'bg-none',
} as const satisfies Record<TInputVariant, TTailwindBgClass>;

export const STROKE_CLASS_BY_INPUT_VARIANT = {
  Standard: 'stroke-standard',
  Contrast: 'stroke-none',
  Utility: 'stroke-none',
} as const satisfies Record<TInputVariant, TTailwindStrokeClass>;
