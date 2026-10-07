import { makeStyles, tableCellClasses } from '@rbx/ui';

const useShareLinkTableStyles = makeStyles()((theme) => ({
  tableContainer: {
    overflowX: 'auto',
    whiteSpace: 'nowrap',
    [`& .${tableCellClasses.root}`]: {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      width: 'fit-content',
      maxWidth: 300,
    },
  },

  shrinkingTableCell: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: 0,
    minWidth: 250,
  },
  actionColumn: {
    width: 36,
    textAlign: 'right',
    visibility: 'visible',
    '@media (hover: hover)': {
      ':not(:hover)': {
        opacity: 0,
      },
    },
  },
  actionColumnVisible: {
    opacity: 1,
  },
  hoveredRowBackground: {
    backgroundColor: theme.palette.states.hover,
  },
  icon: {
    marginLeft: 8,
  },
  iconRow: {
    display: 'flex',
    alignItems: 'center',
  },
  iconWrapper: {
    display: 'inline-flex',
  },
}));

export default useShareLinkTableStyles;
