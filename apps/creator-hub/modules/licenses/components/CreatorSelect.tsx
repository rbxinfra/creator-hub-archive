import type { ChangeEvent, FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Select, selectClasses, MenuItem, makeStyles, ListItemText } from '@rbx/ui';
import type { TGroup, TUser } from '@modules/authentication/types';
import type { Creator } from '@modules/miscellaneous/common';
import { CreatorType, CreatorThumbnailContainer } from '@modules/miscellaneous/common';

interface CreatorSelectProps {
  authenticatedUser: TUser | null;
  groups: TGroup[];
  currentCreator: Creator;
  setCurrentCreator: (creator: Creator) => void;
  label?: string;
  className?: string;
}

const useStyles = makeStyles()((theme) => ({
  avatar: {
    width: 32,
    height: 32,
    marginRight: theme.spacing(1),
  },

  menuItemWrapper: {
    display: 'flex',
    flexWrap: 'nowrap',
    alignItems: 'center',
    // minWidth: 0 lets the name ellipsize instead of overflowing a width-constrained select.
    minWidth: 0,
    [`.${selectClasses.select} &`]: {
      margin: '-4px 0',
    },
  },
}));

const creatorTypeByToken: Record<string, CreatorType> = {
  [CreatorType.User]: CreatorType.User,
  [CreatorType.Group]: CreatorType.Group,
};

interface CreatorSelectItemProps {
  creator: Creator;
  classes: Record<'avatar' | 'menuItemWrapper', string>;
}

const CreatorSelectItem: FunctionComponent<CreatorSelectItemProps> = ({ creator, classes }) => {
  return (
    <div className={classes.menuItemWrapper}>
      <CreatorThumbnailContainer className={classes.avatar} creator={creator} />
      <ListItemText primary={creator.creatorName} primaryTypographyProps={{ noWrap: true }} />
    </div>
  );
};

/** A dropdown component that shows a list of creators (users and groups) along with their icons */
const CreatorSelect: FunctionComponent<CreatorSelectProps> = ({
  authenticatedUser,
  groups,
  currentCreator,
  setCurrentCreator,
  label,
  className,
}) => {
  const { translate } = useTranslation();
  const { classes } = useStyles();
  const labelText = label ?? translate('Label.ExperiencesBy');

  const handleChange = useCallback(
    (event: ChangeEvent<{ value: unknown }>) => {
      const value = String(event.target.value);
      const [creatorType, creatorIdStr] = value.split('-');
      const creatorId = Number(creatorIdStr);
      const parsedCreatorType = creatorTypeByToken[creatorType];

      if (parsedCreatorType === CreatorType.User && authenticatedUser != null) {
        setCurrentCreator({
          creatorId: authenticatedUser.id,
          creatorName: authenticatedUser.name,
          creatorType: CreatorType.User,
        });
        return;
      }

      if (parsedCreatorType === CreatorType.Group) {
        const group = groups.find((ownedGroup) => ownedGroup.id === creatorId);
        if (group != null) {
          setCurrentCreator({
            creatorId: group.id,
            creatorName: group.name,
            creatorType: CreatorType.Group,
          });
        }
      }
    },
    [authenticatedUser, groups, setCurrentCreator],
  );

  const menuItems = useMemo(() => {
    const userMenuItems =
      authenticatedUser == null
        ? []
        : [
            {
              creatorId: authenticatedUser.id,
              creatorName: authenticatedUser.name,
              creatorType: CreatorType.User,
            },
          ];
    const groupMenuItems = groups.map((group) => ({
      creatorId: group.id,
      creatorName: group.name,
      creatorType: CreatorType.Group,
    }));

    return [...userMenuItems, ...groupMenuItems];
  }, [authenticatedUser, groups]);

  return (
    <Select
      className={className}
      label={labelText}
      size='medium'
      margin='dense'
      value={`${currentCreator.creatorType}-${currentCreator.creatorId}`}
      onChange={handleChange}
      data-testid='apply-to-license-creator-select'>
      {menuItems.map((creator) => (
        <MenuItem
          key={`${creator.creatorType}-${creator.creatorId}`}
          value={`${creator.creatorType}-${creator.creatorId}`}>
          <CreatorSelectItem creator={creator} classes={classes} />
        </MenuItem>
      ))}
    </Select>
  );
};

export default CreatorSelect;
