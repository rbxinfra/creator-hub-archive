import React from 'react';
import { useTranslation } from '@rbx/intl';
import { AddIcon, AdjustIcon, Grid, IconButton, makeStyles, Typography } from '@rbx/ui';

const useStyles = makeStyles()((theme) => ({
  controls: {
    display: 'flex',
    alignItems: 'center',
    padding: '4px 12px',
    gap: 4,
  },
  // Label next to the workplace menu divider — Content.Default
  caption: {
    flex: 1,
    color: 'var(--color-content-default)',
  },
  square: {
    borderRadius: theme.border.radius.medium.borderRadius,
  },
}));

type TWorkplaceControlProps = {
  sortButtonRef: React.Ref<HTMLButtonElement>;
  onCreate: VoidFunction;
  setIsSortMenuOpen: (open: boolean) => void;
};

const WorkplaceControls: React.FunctionComponent<TWorkplaceControlProps> = ({
  sortButtonRef,
  onCreate,
  setIsSortMenuOpen,
}) => {
  const { translate } = useTranslation();
  const {
    classes: { controls, caption, square },
  } = useStyles();

  const createGroupLabel = translate('Action.CreateAGroup');

  return (
    <Grid key='controls' classes={{ root: controls }}>
      <Typography classes={{ root: caption }} variant='captionHeader'>
        {createGroupLabel}
      </Typography>
      <IconButton
        size='small'
        classes={{ root: square }}
        color='inherit'
        aria-label={createGroupLabel}
        onClick={onCreate}>
        <AddIcon />
      </IconButton>

      <IconButton
        size='small'
        ref={sortButtonRef}
        classes={{ root: square }}
        color='inherit'
        aria-label={translate('Label.SortBy')}
        onClick={() => {
          setIsSortMenuOpen(true);
        }}>
        <AdjustIcon />
      </IconButton>
    </Grid>
  );
};

export default WorkplaceControls;
