import type { FunctionComponent } from 'react';
import React from 'react';
import { Avatar, Tooltip, makeStyles } from '@rbx/ui';

type TTileAvatarProps = {
  authorName: string;
  authorAvatarUrl: string;
  authorUserId: number | string;
};

const useStyles = makeStyles()((theme) => ({
  avatar: {
    width: 20,
    height: 20,
    marginRight: 8,
    backgroundColor: 'transparent',
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette token; moving to surface would change the border color
    borderColor: theme.palette.background.paper,
  },
}));

const TileAvatar: FunctionComponent<React.PropsWithChildren<TTileAvatarProps>> = ({
  authorName,
  authorAvatarUrl,
  authorUserId,
}) => {
  const {
    classes: { avatar },
  } = useStyles();
  return (
    <Tooltip key={authorUserId} title={authorName}>
      <Avatar
        classes={{ root: avatar }}
        alt={authorName}
        src={authorAvatarUrl}
        variant='circular'
      />
    </Tooltip>
  );
};

export default TileAvatar;
