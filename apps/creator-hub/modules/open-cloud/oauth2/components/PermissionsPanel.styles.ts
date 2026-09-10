import { makeStyles } from '@rbx/ui';

const usePermissionsPanelStyles = makeStyles()((theme) => ({
  body: {
    paddingTop: theme.spacing(0.5),
    paddingBottom: theme.spacing(1.5),
  },
  categorySelect: {
    // Complements the `body` bottom padding so the total gap matches the one the redirect URI
    // field leaves below its own section description.
    marginTop: theme.spacing(1),
    marginBottom: theme.spacing(2),
  },
  retryButton: {
    marginTop: theme.spacing(2),
  },
}));

export default usePermissionsPanelStyles;
