import type { FunctionComponent } from 'react';
import { useContext } from 'react';
import { Icon } from '@rbx/foundation-ui';
import type { TIconProps } from '@rbx/ui';
import { TreeItem, Typography, Grid, ArrowDropDownRoundedIcon } from '@rbx/ui';
import type { MenuItem } from '../interface/menuItem';
import getCategoryItemId from '../utils/getCategoryItemId';
import useLeftNavigationStyles from './LeftNavigation.styles';
import LeftNavigationMenuLabel from './LeftNavigationMenuLabel';
import LeftNavigationPlaceholder from './LeftNavigationPlaceholder';
import LeftNavigationSearchableGroup, {
  CategoryItemIdContext,
  RevealCategoryContext,
} from './LeftNavigationSearchableGroup';

const AnimatedIcon: FunctionComponent = () => (
  <Icon
    key='icon'
    name='icon-filled-chevron-large-down'
    className='[.Mui-expanded_&]:[transform:rotate(180deg)] transition-transform'
    size='XSmall'
  />
);

const CollapseIcon: FunctionComponent<TIconProps> = (props) => (
  <ArrowDropDownRoundedIcon {...props} color='disabled' style={{ transform: 'rotate(180deg)' }} />
);

const ExpandIcon: FunctionComponent<TIconProps> = (props) => (
  <ArrowDropDownRoundedIcon {...props} color='disabled' />
);

const ANIMATED_SLOTS = { icon: AnimatedIcon };
const LEGACY_SLOTS = { collapseIcon: CollapseIcon, expandIcon: ExpandIcon };
const SEARCHABLE_ANIMATED_SLOTS = {
  ...ANIMATED_SLOTS,
  groupTransition: LeftNavigationSearchableGroup,
};
const SEARCHABLE_LEGACY_SLOTS = { ...LEGACY_SLOTS, groupTransition: LeftNavigationSearchableGroup };

const getSlots = (useAnimatedIcons: boolean, isSearchable: boolean) => {
  if (isSearchable) {
    return useAnimatedIcons ? SEARCHABLE_ANIMATED_SLOTS : SEARCHABLE_LEGACY_SLOTS;
  }
  return useAnimatedIcons ? ANIMATED_SLOTS : LEGACY_SLOTS;
};

export interface FeaturesProps<T = unknown> {
  nodeId: string;
  header: string;
  items: MenuItem<T>[];
  onSelectItem: (item: MenuItem<T>) => void;
  parentItem?: MenuItem<T>;
  useAnimatedIcons?: boolean;
  /** How deep this category's items are: 1 for the children of a top-level category. */
  depth?: number;
}

const LeftNavigationSubMenu = <T,>({
  nodeId,
  header,
  items,
  onSelectItem,
  parentItem,
  useAnimatedIcons = false,
  depth = 1,
}: FeaturesProps<T>) => {
  const labelContent = parentItem ? (
    <Grid
      onClick={(event) => {
        onSelectItem(parentItem);
        event.preventDefault();
      }}>
      <Typography variant='smallLabel2' color='primary'>
        {header}
      </Typography>
    </Grid>
  ) : (
    <Typography variant='smallLabel2' color='primary'>
      {header}
    </Typography>
  );
  const { classes: styles } = useLeftNavigationStyles();
  // Set when the menu keeps collapsed items in the page for find in page.
  const isSearchable = useContext(RevealCategoryContext) !== undefined;

  // TODO (mbae 08/28/23) CRF-3901: TreeView usage in CD
  // NOTE (mbae 08/28/23): translate(-4px) is applied to TreeView headers two-levels deep,
  // which is not correct, but our usage of TreeView in CD is fighting the design system.
  return (
    <CategoryItemIdContext.Provider value={nodeId}>
      <TreeItem
        nodeId={nodeId}
        label={labelContent}
        // Category rows only expand/collapse (or route via label onClick when
        // parentItem is set) — never treat them as the selected page.
        disableSelection
        slots={getSlots(useAnimatedIcons, isSearchable)}
        classes={{
          content: styles.treeParentItemContent,
        }}>
        {items.map((item, index) => {
          const { title, key, subItems } = item;
          if (item.isPlaceholder) {
            return <LeftNavigationPlaceholder key={key} item={item} index={index} depth={depth} />;
          }
          return subItems ? (
            <LeftNavigationSubMenu
              nodeId={getCategoryItemId(key)}
              key={getCategoryItemId(key)}
              header={title}
              items={subItems}
              onSelectItem={onSelectItem}
              useAnimatedIcons={useAnimatedIcons}
              depth={depth + 1}
            />
          ) : (
            <TreeItem
              key={item.key}
              nodeId={item.key}
              label={<LeftNavigationMenuLabel item={item} />}
              onClick={() => onSelectItem(item)}
              classes={{
                content: styles.treeItemContent,
              }}
            />
          );
        })}
      </TreeItem>
    </CategoryItemIdContext.Provider>
  );
};

export default LeftNavigationSubMenu;
