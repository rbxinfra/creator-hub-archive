import React from 'react';
import { Skeleton } from '@rbx/foundation-ui';
import type { MenuItem } from '../interface/menuItem';

// Varied so the placeholder rows read as a list of labels; all stop short of the chevron slot.
const LABEL_WIDTHS = ['64%', '48%', '72%', '56%'];

// Where a real row's label starts at each depth (LeftNavigation.styles indents nested rows to
// 24px and 36px, plus the label's 4px padding). 28px and 40px are off the padding scale.
const LABEL_INSETS = ['padding-left-medium', 'padding-left-[28px]', 'padding-left-[40px]'];

export interface LeftNavigationPlaceholderProps<T> {
  item: MenuItem<T>;
  index: number;
  depth: number;
}

/**
 * A skeleton row holding an item's slot while it loads, followed by rows for its sub-items when
 * it's an expanded category. A plain list item rather than a TreeItem: the tree only registers
 * TreeItems, so keyboard navigation and selection skip it, and aria-hidden keeps it from screen
 * readers. Sized like a real row: 40px tall with a label-height bar, its sub-items directly
 * below it and 4px apart.
 */
const LeftNavigationPlaceholder = <T,>({
  item,
  index,
  depth,
}: LeftNavigationPlaceholderProps<T>) => (
  <li aria-hidden className='flex flex-col'>
    <div
      className={`flex items-center min-height-1000 padding-right-medium text-label-medium ${
        LABEL_INSETS[Math.min(depth, LABEL_INSETS.length - 1)]
      }`}>
      <Skeleton variant='Text' width={LABEL_WIDTHS[index % LABEL_WIDTHS.length]} />
    </div>
    {item.subItems && item.subItems.length > 0 && (
      <ul className='flex flex-col gap-xsmall margin-none padding-none'>
        {item.subItems.map((subItem, subIndex) => (
          <LeftNavigationPlaceholder
            key={subItem.key}
            item={subItem}
            index={subIndex}
            depth={depth + 1}
          />
        ))}
      </ul>
    )}
  </li>
);

export default LeftNavigationPlaceholder;
