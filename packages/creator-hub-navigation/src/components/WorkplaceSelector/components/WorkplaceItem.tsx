import React from 'react';
import type { TTypographyProps } from '@rbx/ui';
import { Grid, Typography, makeStyles } from '@rbx/ui';
import { LABEL_HIDE_TRANSITION, LABEL_SHOW_TRANSITION } from '../../../layout/constants';
import type { TWorkspace } from '../../../providers/WorkspaceProvider/constants';
import WorkspaceThumbnailContainer from './WorkplaceThumbnailContainer';

type TWorkplaceItemProps = {
  workspace: TWorkspace;
  collapsed?: boolean;
  /** Centers the thumbnail. Used when the trigger is the caption-sized box. */
  centerIcon?: boolean;
  variant?: TTypographyProps['variant'];
};

// Same box as a primary-rail Medium icon (Rail.styles ICON_WIDTH).
const AVATAR_SIZE = 20;

const useStyles = makeStyles()((theme) => ({
  root: {
    width: '100%',
    height: '100%',
    display: 'grid',
    gridTemplateColumns: 'auto 1fr auto',
    alignItems: 'center',
    gap: 18,
  },
  avatar: {
    height: AVATAR_SIZE,
    width: AVATAR_SIZE,
    minHeight: AVATAR_SIZE,
    minWidth: AVATAR_SIZE,
    maxHeight: AVATAR_SIZE,
    maxWidth: AVATAR_SIZE,
  },
  label: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    // lineHeight 100% is casing the bottoms of letters like y and g to be clipped
    lineHeight: 'unset',
    transition: LABEL_SHOW_TRANSITION,
    [theme.breakpoints.up('Large')]: {
      fontSize: 14,
    },
  },
  hiddenLabel: {
    opacity: 0,
    transition: LABEL_HIDE_TRANSITION,
  },
}));

const WorkplaceItem: React.FunctionComponent<TWorkplaceItemProps> = ({
  workspace,
  variant = 'smallLabel2',
  collapsed = false,
  centerIcon = false,
}) => {
  const {
    cx,
    classes: { root, label, hiddenLabel, avatar },
  } = useStyles();

  if (centerIcon) {
    return (
      <span className='flex size-full items-center justify-center'>
        <WorkspaceThumbnailContainer creator={workspace} className={avatar} />
      </span>
    );
  }

  return (
    <Grid classes={{ root }}>
      <WorkspaceThumbnailContainer creator={workspace} className={avatar} />
      <Grid sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <Typography
          variant={variant}
          title={workspace.creatorName}
          classes={{
            root: cx(label, {
              [hiddenLabel]: collapsed,
            }),
          }}
          noWrap>
          {workspace.creatorName}
        </Typography>
      </Grid>
    </Grid>
  );
};

export default WorkplaceItem;
