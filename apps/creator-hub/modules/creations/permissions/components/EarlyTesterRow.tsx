import type { FC } from 'react';
import { Avatar, IconButton, TableCell, TableRow } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import type { EarlyTesterProfile } from '../hooks/useEarlyTesters';

type EarlyTesterRowProps = {
  profile: EarlyTesterProfile;
  onRemove: (userId: number, displayName: string) => void;
  isDisabled?: boolean;
};

const EarlyTesterRow: FC<EarlyTesterRowProps> = ({ profile, onRemove, isDisabled }) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');

  return (
    <TableRow>
      <TableCell className='padding-small'>
        <Avatar size='Large' src={profile.avatarHeadshotUrl} alt='' />
      </TableCell>
      <TableCell className='width-full !padding-x-none'>
        <p className='margin-none content-emphasis text-title-medium'>{profile.displayName}</p>
        <p className='margin-none'>{`@${profile.username}`}</p>
      </TableCell>
      <TableCell>
        <IconButton
          variant='Utility'
          icon='icon-regular-trash-can'
          size='Medium'
          isDisabled={isDisabled}
          ariaLabel={translate('Action.RemoveUser', { user: profile.displayName })}
          onClick={() => onRemove(profile.id, profile.displayName)}
        />
      </TableCell>
    </TableRow>
  );
};

export default EarlyTesterRow;
