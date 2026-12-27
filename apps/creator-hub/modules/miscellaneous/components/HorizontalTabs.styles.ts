import { makeStyles } from '@rbx/ui';

const useHorizontalTabsStyles = makeStyles()((theme) => ({
  filledMenuTab: {
    // oxlint-disable-next-line typescript/no-deprecated -- deferred to the systematic legacy palette migration
    backgroundColor: theme.palette.media.toolbar,
    color: theme.palette.content.muted,
  },
}));

export default useHorizontalTabsStyles;
