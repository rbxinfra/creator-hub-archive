import { makeStyles } from '@rbx/ui';

const useScopeSelectionTableStyles = makeStyles()((theme) => ({
  table: {
    paddingTop: theme.spacing(4),
    paddingBottom: theme.spacing(4),
  },

  pagination: {
    whiteSpace: 'nowrap',
    borderBottom: 'none',
    display: 'flex',
  },

  paginationToolbar: {
    padding: '0px',
  },

  warningIcon: {
    marginLeft: theme.spacing(1),
  },
}));

export default useScopeSelectionTableStyles;
