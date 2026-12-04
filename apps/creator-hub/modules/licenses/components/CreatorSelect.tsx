import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { TGroup, TUser } from '@modules/authentication/types';
import type { Creator } from '@modules/miscellaneous/common';
import { CreatorType, CreatorThumbnailContainer } from '@modules/miscellaneous/common';

const CreatorSelectTestId = 'apply-to-license-creator-select';
const CreatorThumbnailClassName = 'size-400 shrink-0';

interface CreatorSelectProps {
  authenticatedUser: TUser | null;
  groups: TGroup[];
  currentCreator: Creator;
  setCurrentCreator: (creator: Creator) => void;
  label?: string;
  className?: string;
}

const creatorTypeByToken: Record<string, CreatorType> = {
  [CreatorType.User]: CreatorType.User,
  [CreatorType.Group]: CreatorType.Group,
};

function getCreatorValue(creator: Pick<Creator, 'creatorType' | 'creatorId'>): string {
  return `${creator.creatorType}-${creator.creatorId}`;
}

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
  const labelText = label ?? translate('Label.ExperiencesBy');

  const handleValueChange = useCallback(
    (value: string) => {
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
    <div className={className} data-testid={CreatorSelectTestId}>
      <Dropdown
        className='width-full'
        size='Medium'
        label={labelText}
        placeholder={labelText}
        value={getCreatorValue(currentCreator)}
        onValueChange={handleValueChange}>
        <Menu size='Medium'>
          {menuItems.map((creator) => {
            const value = getCreatorValue(creator);
            return (
              // Creator selection intentionally matches the global workplace selector's plain-name
              // treatment; verified badges are reserved for creator attribution surfaces.
              <MenuItem
                key={value}
                value={value}
                title={creator.creatorName ?? ''}
                leading={
                  <CreatorThumbnailContainer
                    className={CreatorThumbnailClassName}
                    creator={creator}
                  />
                }
              />
            );
          })}
        </Menu>
      </Dropdown>
    </div>
  );
};

export default CreatorSelect;
