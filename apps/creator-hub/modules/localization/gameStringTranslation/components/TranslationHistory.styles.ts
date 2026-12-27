import { makeStyles } from '@rbx/ui';

const useTranslationHistoryStyles = makeStyles()((theme) => ({
  container: {
    padding: theme.spacing(2, 0, 2, 0),
  },

  grid: {
    paddingTop: 15,
  },

  entry: {
    paddingBottom: 10,
  },

  text: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.secondary,
    overflowWrap: 'anywhere',
  },

  divider: {
    opacity: 0.5,
    marginBottom: 10,
  },

  emptyText: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.secondary,
  },

  errorGrid: {
    paddingTop: theme.spacing(1),
  },

  errorText: {
    marginLeft: theme.spacing(2 / 3),
  },

  link: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.primary,
  },

  metadataContainter: {
    marginBottom: 10,
  },
}));

export default useTranslationHistoryStyles;
