import { makeStyles } from '@rbx/ui';

const useEntryListStyle = makeStyles()((theme) => ({
  list: {
    overflow: 'hidden',
  },

  buttonListItem: {
    paddingLeft: 32,
  },

  text: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  shimmerText: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.stateSecondary.outlinedRestingBorder,
  },
}));

export default useEntryListStyle;
