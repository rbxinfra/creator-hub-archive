import React, { useCallback, useState } from 'react';
import { Typography, TreeItem, TreeView } from '@rbx/ui';
import type { MenuItem } from '../interface/menuItem';
import getCategoryItemId from '../utils/getCategoryItemId';
import useLeftNavigationStyles from './LeftNavigation.styles';
import LeftNavigationMenuLabel from './LeftNavigationMenuLabel';
import LeftNavigationPlaceholder from './LeftNavigationPlaceholder';
import { RevealCategoryContext } from './LeftNavigationSearchableGroup';
import LeftNavigationSubMenu from './LeftNavigationSubMenu';

// TODO (mbae, 10/25/22): CRF-1647 Make usages of LeftNavigation MenuItem and its usages generic
export interface LeftNavigationMenuProps<T = unknown> {
  header?: string;
  items: MenuItem<T>[];
  onSelectItem: (item: MenuItem<T>) => void;
  sidebarSubHeaderClassNameOverride?: string;
  activeKey?: string;
  defaultExpanded?: string[];
  useAnimatedIcons?: boolean;
  onExpandedItemsChange?: (event: React.SyntheticEvent | null, itemIds: string[]) => void;
  /**
   * Keeps collapsed categories' items in the page so find in page (Ctrl/Cmd+F) matches them, and
   * expands a category when find matches inside it.
   */
  searchableWhenCollapsed?: boolean;
}

const NO_EXPANDED_ITEMS: string[] = [];

// TODO: Figure out a way to fix LeftNavigationMenu so that the Link component actually works
const LeftNavigationMenu = <T,>({
  header,
  items,
  activeKey,
  onSelectItem,
  sidebarSubHeaderClassNameOverride,
  defaultExpanded = NO_EXPANDED_ITEMS,
  useAnimatedIcons = false,
  onExpandedItemsChange,
  searchableWhenCollapsed = false,
}: React.PropsWithChildren<LeftNavigationMenuProps<T>>) => {
  const { classes: styles } = useLeftNavigationStyles();
  // Held here rather than in the tree so find in page can expand a category. Like the tree's own
  // state, it starts from `defaultExpanded` and starts over when the header changes.
  const [expansion, setExpansion] = useState({ header, itemIds: defaultExpanded });
  const expandedItems = expansion.header === header ? expansion.itemIds : defaultExpanded;

  const handleExpandedItemsChange = useCallback(
    (event: React.SyntheticEvent | null, itemIds: string[]) => {
      setExpansion({ header, itemIds });
      onExpandedItemsChange?.(event, itemIds);
    },
    [header, onExpandedItemsChange],
  );

  const revealCategory = useCallback(
    (itemId: string) => {
      if (!expandedItems.includes(itemId)) {
        handleExpandedItemsChange(null, [...expandedItems, itemId]);
      }
    },
    [expandedItems, handleExpandedItemsChange],
  );

  return (
    <RevealCategoryContext.Provider value={searchableWhenCollapsed ? revealCategory : undefined}>
      {header && (
        <Typography
          className={sidebarSubHeaderClassNameOverride ?? styles.sidebarSubHeaderText}
          variant='overline'
          component='h1'>
          {header}
        </Typography>
      )}
      <TreeView
        classes={{
          root: styles.treeViewRoot,
        }}
        selectedItems={activeKey ?? ''}
        key={header}
        expandedItems={expandedItems}
        onExpandedItemsChange={handleExpandedItemsChange}>
        {items.map((item, index) => {
          const { title, key, subItems = null } = item;

          if (item.isPlaceholder) {
            return <LeftNavigationPlaceholder key={key} item={item} index={index} depth={0} />;
          }

          return subItems && subItems.length > 0 ? (
            <LeftNavigationSubMenu
              nodeId={getCategoryItemId(key)}
              key={key}
              header={title}
              items={subItems}
              onSelectItem={onSelectItem}
              parentItem={item.isParentLink ? item : undefined}
              useAnimatedIcons={useAnimatedIcons}
            />
          ) : (
            <TreeItem
              classes={{
                content: styles.treeParentItemContent,
              }}
              nodeId={key}
              key={key}
              onClick={(event: React.MouseEvent<HTMLLIElement>) => {
                event.preventDefault();
                onSelectItem(item);
              }}
              onKeyDown={(e: React.KeyboardEvent<HTMLLIElement>) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onSelectItem(item);
                }
              }}
              label={
                <Typography variant='smallLabel2' color='primary' className='width-full'>
                  <LeftNavigationMenuLabel item={item} />
                </Typography>
              }
            />
          );
        })}
      </TreeView>
    </RevealCategoryContext.Provider>
  );
};

export default LeftNavigationMenu;
